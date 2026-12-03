import 'dart:convert';
import 'dart:io';

import 'package:conta_a_dois/ledger.dart';
import 'package:conta_a_dois/store.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final fixture = jsonDecode(
    File('test/fixtures/react_backup.json').readAsStringSync(),
  ) as RowData;
  final expected = fixture.record('expected');

  test('lê um backup v1 do React e conserva todos os registos', () {
    final ledger = Ledger.fromJson(fixture['state']);
    expect(jsonDecode(ledger.encode()), fixture['state']);
    expect(Ledger.decode(ledger.encode()).data, ledger.data);
  });

  test('conserva as referências bancárias quando abre e exporta um backup', () {
    final ledger = Ledger.fromJson(fixture['state']);
    final payments = ledger.rows('payments');
    final reference = 'santander:' + List.filled(64, 'a').join();
    payments.first['bankReference'] = reference;
    final restored = Ledger.decode(ledger.encode());
    expect(restored.rows('payments').first['bankReference'], reference);
    payments[1]['bankReference'] = reference;
    expect(() => Ledger.decode(ledger.encode()), throwsFormatException);
  });

  test('os saldos e responsabilidades coincidem com React em três meses e três perspetivas', () {
    final ledger = Ledger.fromJson(fixture['state']);
    for (final item in expected['summaries'] as List) {
      final row = item as RowData;
      final summary = ledger.summarize(
        row.str('month'),
        perspective: row.str('who'),
        asOf: '2025-03-31',
      );
      expect(
        {
          'income': summary.income,
          'shared': summary.shared,
          'personal': summary.personal,
          'planned': summary.planned,
          'available': summary.available,
          'forecast': summary.forecast,
          'credit': summary.credit,
          'received': summary.received,
          'estimated': summary.estimated,
          'pendingIncome': summary.pendingIncome,
          'unpaid': summary.unpaid,
          'savingRemaining': summary.savingRemaining,
          'home': summary.home,
          'expenses': summary.expenses,
        },
        row['value'],
        reason: '${row['month']} · ${row['who']}',
      );
    }
    expect(ledger.settlement('2025-01-31').json, expected['settlement']);
    expect(
      ledger.cardUsed(ledger.rows('cards').single.id),
      expected['cardUsed'],
    );
    expect(ledger.toCsv(ledger.cashflow('2025-01', 'joint')), expected['csv']);
  });

  test('a divisão de um cêntimo e os valores grandes mantêm precisão', () {
    expect(allocate(3, (1, 1)), (2, 1));
    expect(
      allocate(10000000001, (9999999999, 9000000000)).forView('joint'),
      10000000001,
    );
    expect(parseMoney('1.025,03 €'), 102503);
    expect(parseMoney('-25,09', allowNegative: true), -2509);
    expect(() => parseMoney('100.000.000,01'), throwsFormatException);
  });

  test(
    'prestações e pagamentos de fatura são repartidos sem despesa duplicada',
    () {
      final ledger = Ledger.fromJson(fixture['state']);
      final card = ledger.rows('cards').single;
      ledger.addPurchase(
        card.id,
        {
          'description': 'Compra para testar',
          'amount': 10001,
          'category': 'Outros',
          'scope': 'shared',
          'owner': 'a',
          'rule': splitRule('fixed', 3334),
        },
        '2025-01-25',
        3,
      );
      final parts = ledger
          .rows('expenses')
          .where((e) => e.description == 'Compra para testar')
          .toList();
      expect(parts.map((e) => [e.amount, e.due]), [
        [3334, '2025-03-05'],
        [3334, '2025-04-05'],
        [3333, '2025-05-05'],
      ]);
      expect(parts.total((e) => e.shares.$1), 3334);
      final expenseCount = ledger.rows('expenses').length;
      final used = ledger.cardUsed(card.id);
      ledger.payStatement(card.id, '2025-03', 'b', 9000, '2025-03-05');
      expect(ledger.rows('expenses'), hasLength(expenseCount));
      expect(ledger.cardUsed(card.id), used - 9000);
      final payments = ledger
          .rows('payments')
          .where((p) => p['groupId'] != null);
      expect(payments, hasLength(2));
      expect(payments.map((p) => p['groupId']).toSet(), hasLength(1));
      expect(() => Ledger.fromJson(ledger.data), returnsNormally);
    },
  );

  test(
    'recorrências repetem uma vez e terminar conserva ocorrências pagas',
    () {
      final ledger = Ledger.fromJson(fixture['state']);
      final series = ledger.rows('expenses').first.str('seriesId');
      ledger.ensureMonth('2025-05');
      final generated = ledger.rows('expenses').length;
      ledger.ensureMonth('2025-05');
      expect(ledger.rows('expenses'), hasLength(generated));
      final feb = ledger
          .rows('expenses')
          .firstWhere(
            (e) => e['seriesId'] == series && e.due.startsWith('2025-02'),
          );
      ledger.recordPayment(feb.id, 'a', 1234, '2025-02-05');
      ledger.stopSeries(series, '2025-01');
      expect(feb.flag('voided'), false);
      expect(
        ledger.active('expenses').where((e) => e['seriesId'] == series),
        hasLength(2),
      );
    },
  );

  test('backups inválidos são rejeitados sem alterar espaços locais', () async {
    final store = MemoryStore();
    final ledger = Ledger.fromJson(fixture['state']);
    final saved = await store.save(Space.real, ledger, null);
    final corrupt = ledger.copy();
    corrupt.rows('expenses').first['shares'] = [0, 1];
    await expectLater(
      store.save(Space.real, corrupt, saved.revision),
      throwsFormatException,
    );
    expect((await store.load(Space.real))!.data, saved.data);
    expect(await store.load(Space.demo), isNull);
  });

  test(
    'uma escrita antiga é recusada e um backup recupera dados corrompidos',
    () async {
      final store = MemoryStore();
      final ledger = Ledger.fromJson(fixture['state']);
      final first = await store.save(Space.real, ledger, null);
      final next = await store.save(Space.real, first.copy(), first.revision);
      await expectLater(
        store.save(Space.real, first, first.revision),
        throwsA(isA<RevisionConflict>()),
      );
      await expectLater(
        store.restore(Space.real, first, expectedSnapshot: first.encode()),
        throwsA(isA<RevisionConflict>()),
      );
      expect((await store.load(Space.real))!.revision, next.revision);
      await store.update(store.key(Space.real), (_) => '{');
      final restored = await store.restore(
        Space.real,
        ledger,
        expectedSnapshot: '{',
      );
      expect(restored.data, ledger.data);
    },
  );
}

class MemoryStore extends LedgerStore {
  final data = <String, String>{};
  @override
  Future<String?> read(String key) async => data[key];
  @override
  Future<void> update(String key, String Function(String?) apply) async =>
      data[key] = apply(data[key]);
}
