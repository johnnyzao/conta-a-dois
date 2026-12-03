import 'dart:convert';
import 'dart:math';

import 'package:intl/intl.dart';

part 'ledger_validation.dart';
part 'ledger_reports.dart';

typedef RowData = Map<String, dynamic>;
typedef Pair = (int, int);
const people = ['a', 'b'];
const limitCents = 10000000000;
const categories = [
  'Habitação',
  'Água',
  'Energia',
  'Internet',
  'Supermercado',
  'Transportes',
  'Saúde',
  'Lazer',
  'Subscrições',
  'Obras',
  'Outros',
];
const homeCategories = ['Habitação', 'Água', 'Energia', 'Internet'];
const ruleNames = {
  'equal': '50 / 50',
  'income': 'Proporcional ao rendimento',
  'percent': 'Percentagem personalizada',
  'fixed': 'Montantes fixos',
};

extension RecordFields on RowData {
  String str(String key) => this[key] as String;
  String? optional(String key) => this[key] as String?;
  int cents(String key) => this[key] as int;
  bool flag(String key) => this[key] == true;
  RowData record(String key) => this[key] as RowData;
  Pair pair(String key) {
    final values = this[key] as List;
    return (values[0] as int, values[1] as int);
  }

  String get id => str('id');
  String get due => str('due');
  String get description => str('description');
  int get amount => cents('amount');
  Pair get shares => pair('shares');
}

extension PairValues on Pair {
  List<int> get json => [$1, $2];
  int forPerson(String who) => who == 'a' ? $1 : $2;
  int forView(String who) => who == 'joint' ? $1 + $2 : forPerson(who);
}

extension RecordList on Iterable<RowData> {
  RowData? identified(String id) => where((row) => row.id == id).firstOrNull;
  int total(int Function(RowData) amount) =>
      fold(0, (running, row) => running + amount(row));
}

final _random = Random.secure();
String uid() {
  final bytes = List.generate(16, (_) => _random.nextInt(256));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
}

String two(int number) => number.toString().padLeft(2, '0');
String dateIso(DateTime date) =>
    '${date.year}-${two(date.month)}-${two(date.day)}';
String today() => dateIso(DateTime.now());
String yearMonth(String date) => date.substring(0, 7);
String currentMonth() => yearMonth(today());
String addMonth(String month, int offset) {
  final date = DateTime.parse('$month-01');
  return yearMonth(dateIso(DateTime(date.year, date.month + offset)));
}

String dayIn(String month, int day) {
  final date = DateTime.parse('$month-01');
  return '$month-${two(min(day, DateTime(date.year, date.month + 1, 0).day))}';
}

String endOf(String month) => dayIn(month, 31);
String earliest(String a, String b) => before(a, b) ? a : b;
bool before(String a, String b) => a.compareTo(b) < 0;
bool onOrBefore(String a, String b) => a.compareTo(b) <= 0;
String dateLabel(String date) => date.split('-').reversed.join('/');
String monthLabel(String month, {bool short = false}) => DateFormat(
  short ? 'MMM y' : "MMMM 'de' y",
  'pt_PT',
).format(DateTime.parse('$month-15'));

String moneyInput(int cents) =>
    '${cents < 0 ? '-' : ''}${cents.abs() ~/ 100},${two(cents.abs() % 100)}';
String money(int cents) {
  final units = (cents.abs() ~/ 100).toString().replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+(?!\d))'),
    (_) => '.',
  );
  return '${cents < 0 ? '-' : ''}$units,${two(cents.abs() % 100)} €';
}

int parseMoney(String raw, {bool allowNegative = false}) {
  var value = raw.trim().replaceAll(RegExp(r'[€\s]'), '');
  if (RegExp(r'^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$').hasMatch(value)) {
    value = value.replaceAll('.', '');
  }
  if (!RegExp(r'^-?\d+([,.]\d{1,2})?$').hasMatch(value)) {
    throw const FormatException(
      'Indica um valor válido, com até duas casas decimais.',
    );
  }
  final negative = value.startsWith('-');
  final parts = value.replaceFirst('-', '').split(RegExp('[,.]'));
  final fraction = parts.length == 2 ? parts[1].padRight(2, '0') : '00';
  final amount =
      BigInt.parse(parts.first) * BigInt.from(100) + BigInt.parse(fraction);
  if (amount > BigInt.from(limitCents) ||
      (!allowNegative && negative && amount != BigInt.zero)) {
    throw const FormatException('O valor está fora do intervalo permitido.');
  }
  return amount.toInt() * (negative ? -1 : 1);
}

Pair allocate(int total, Pair weights) {
  if (total < 0 || weights.$1 < 0 || weights.$2 < 0) {
    throw const FormatException('Divisão inválida.');
  }
  final a = BigInt.from(weights.$1);
  final b = BigInt.from(weights.$2);
  final divisor = a + b;
  if (divisor == BigInt.zero) return allocate(total, (1, 1));
  final units = BigInt.from(total);
  final first = units * a;
  final second = units * b;
  var left = (first ~/ divisor).toInt();
  var right = (second ~/ divisor).toInt();
  if (left + right < total) {
    if (first % divisor >= second % divisor) {
      left++;
    } else {
      right++;
    }
  }
  return (left, right);
}

String other(String who) => who == 'a' ? 'b' : 'a';
RowData splitRule(String kind, [int amount = 50]) => {
  'kind': kind,
  'a': amount,
};

class Ledger {
  Ledger._(this.data);
  factory Ledger.fromJson(Object? input) => Ledger._(_validate(input));
  factory Ledger.decode(String json) => Ledger.fromJson(jsonDecode(json));
  factory Ledger.empty({
    String? month,
    List<String> members = const ['Pessoa A', 'Pessoa B'],
  }) {
    final start = month ?? currentMonth();
    return Ledger._({
      'version': 1,
      'revision': 0,
      'startMonth': start,
      'generated': <String>[start],
      'household': <String, dynamic>{
        'name': 'A nossa casa',
        'members': [...members],
        'rule': splitRule('income'),
        'homeTarget': 30,
        'opening': [0, 0],
      },
      for (final key in _collections.keys) key: <RowData>[],
    });
  }

  final RowData data;
  RowData get household => data.record('household');
  String get startMonth => data.str('startMonth');
  String get name => household.str('name');
  List<String> get members => (household['members'] as List).cast<String>();
  String member(String person) => switch (person) {
    'a' => members[0],
    'b' => members[1],
    _ => 'O casal',
  };
  int get revision => data.cents('revision');
  List<RowData> rows(String key) => (data[key] as List).cast<RowData>();
  Iterable<RowData> active(String key) =>
      rows(key).where((row) => !row.flag('voided'));
  String encode() => jsonEncode(data);
  Ledger copy() => Ledger._(jsonDecode(encode()) as RowData);

  Pair monthlyIncomes(String month) {
    final income = active('incomes').where((i) => i.due.startsWith(month));
    return (
      income.where((i) => i['person'] == 'a').total((i) => i.amount),
      income.where((i) => i['person'] == 'b').total((i) => i.amount),
    );
  }

  Pair sharesFor(RowData expense, String month) {
    final total = expense.amount;
    if (expense['scope'] == 'personal') {
      return expense['owner'] == 'a' ? (total, 0) : (0, total);
    }
    final rule = expense.record('rule');
    final first = rule.cents('a');
    switch (rule.str('kind')) {
      case 'fixed':
        if (first > total) {
          throw const FormatException(
            'O montante da primeira pessoa não pode exceder o total.',
          );
        }
        return (first, total - first);
      case 'percent':
        if (first > 10000) {
          throw const FormatException(
            'A percentagem deve estar entre 0 e 100.',
          );
        }
        return allocate(total, (first, 10000 - first));
      case 'income':
        return allocate(total, monthlyIncomes(month));
      default:
        return allocate(total, (1, 1));
    }
  }

  RowData addIncome(RowData input, {bool recurring = false}) =>
      _addOccurrence('income', input, recurring);
  RowData addExpense(RowData input, {bool recurring = false}) => _addOccurrence(
    'expense',
    {...input, 'shares': sharesFor(input, yearMonth(input.due)).json},
    recurring,
  );

  RowData _addOccurrence(String type, RowData input, bool recurring) {
    final item = {...input, 'id': uid()};
    if (recurring) {
      final id = uid();
      item['seriesId'] = id;
      rows('series').add({
        'id': id,
        'type': type,
        'start': yearMonth(item.due),
        'day': int.parse(item.due.substring(8)),
        type: {...item}..remove('receivedDate'),
      });
    }
    rows('${type}s').add(item);
    return item;
  }

  void ensureMonth(String selected) {
    var month = startMonth;
    for (
      var n = 0;
      n < 120 && onOrBefore(month, selected);
      n++, month = addMonth(month, 1)
    ) {
      for (final type in ['income', 'expense']) {
        final occurrences = rows('${type}s');
        for (final series in rows('series')) {
          final end = series.optional('end');
          if (series['type'] != type ||
              before(month, series.str('start')) ||
              (series['frequency'] == 'annual' &&
                  month.substring(5) != series.str('start').substring(5)) ||
              (end != null && before(end, month))) {
            continue;
          }
          if (occurrences.any(
            (o) => o['seriesId'] == series.id && o.due.startsWith(month),
          )) {
            continue;
          }
          final occurrence = {
            ...series.record(type),
            'id': uid(),
            'seriesId': series.id,
            'due': dayIn(month, series.cents('day')),
          }..remove('receivedDate');
          if (type == 'expense') {
            occurrence['shares'] = sharesFor(occurrence, month).json;
          }
          occurrences.add(occurrence);
        }
      }
      for (final goal in rows(
        'goals',
      ).where((g) => onOrBefore(g.str('start'), month))) {
        if (rows('plans')
            .any((p) => p['goalId'] == goal.id && p['month'] == month)) {
          continue;
        }
        final monthly = goal.cents('monthly');
        final shares = switch (goal['owner']) {
          'a' => (monthly, 0),
          'b' => (0, monthly),
          _ => allocate(monthly, (1, 1)),
        };
        rows('plans').add({
          'id': uid(),
          'goalId': goal.id,
          'month': month,
          'shares': shares.json,
        });
      }
      final generated = data['generated'] as List;
      if (!generated.contains(month)) generated.add(month);
    }
  }

  void stopSeries(String id, String lastMonth) {
    final series = rows('series').identified(id);
    if (series == null) return;
    series['end'] = lastMonth;
    for (final item in active('incomes').followedBy(active('expenses'))) {
      if (item['seriesId'] == id &&
          before(lastMonth, yearMonth(item.due)) &&
          item['receivedDate'] == null &&
          paid(item.id) == 0) {
        item['voided'] = true;
      }
    }
  }

  int paid(String id, [String until = '9999-12-31']) => rows('payments')
      .where((p) => p['expenseId'] == id && onOrBefore(p.str('date'), until))
      .total((p) => p.amount);
  String paymentStatus(RowData item) {
    final amount = paid(item.id);
    return amount == item.amount
        ? 'Pago'
        : amount > 0
        ? 'Parcial'
        : 'Por pagar';
  }

  void assertActual(String date) {
    if (before(today(), date)) {
      throw const FormatException(
        'Um movimento realizado não pode ter uma data futura.',
      );
    }
    if (before(date, '$startMonth-01')) {
      throw const FormatException(
        'O movimento é anterior ao início do agregado. Usa o saldo inicial para valores anteriores.',
      );
    }
  }

  void recordPayment(
    String id,
    String who,
    int amount,
    String date, {
    String? group,
  }) {
    final item = active('expenses').identified(id);
    if (item == null || amount <= 0 || amount > item.amount - paid(id)) {
      throw const FormatException(
        'O pagamento deve ser maior que zero e não pode exceder o valor em falta.',
      );
    }
    assertActual(date);
    rows('payments').add({
      'id': uid(),
      'expenseId': id,
      'person': who,
      'amount': amount,
      'date': date,
      'groupId': ?group,
    });
  }

  void recordSettlement(String from, int amount, String date) {
    assertActual(date);
    if (amount <= 0 || amount > -settlement(date).forPerson(from)) {
      throw const FormatException(
        'O montante excede a dívida nessa data. Revê o acerto antes de transferir.',
      );
    }
    rows('transfers')
        .add({'id': uid(), 'from': from, 'amount': amount, 'date': date});
  }

  int cardUsed(String cardId) =>
      active('expenses')
          .where((e) => e['cardId'] == cardId)
          .total((e) => e.amount - paid(e.id));

  List<RowData> statement(String cardId, String month) =>
      active('expenses')
          .where((e) => e['cardId'] == cardId && e.due.startsWith(month))
          .toList()
        ..sort((a, b) {
          final date = a.due.compareTo(b.due);
          return date == 0 ? a.id.compareTo(b.id) : date;
        });

  void addPurchase(
    String cardId,
    RowData input,
    String date,
    int installments,
  ) {
    final card = rows('cards').identified(cardId);
    final total = input.amount;
    if (card == null ||
        total <= 0 ||
        installments < 1 ||
        installments > 60 ||
        total < installments) {
      throw const FormatException(
        'Revê o cartão, o montante e o número de prestações (1 a 60).',
      );
    }
    if (total + cardUsed(cardId) > card.cents('limit')) {
      throw const FormatException(
        'A compra excede o limite disponível do cartão.',
      );
    }
    if (before(date, '$startMonth-01')) {
      throw const FormatException('A compra é anterior ao início do agregado.');
    }
    final purchaseId = uid();
    final base = total ~/ installments;
    final remainder = total % installments;
    final shares = sharesFor(input, yearMonth(date));
    var allocated = 0;
    var processed = 0;
    for (var i = 0; i < installments; i++) {
      final amount = base + (i < remainder ? 1 : 0);
      processed += amount;
      final cumulative = allocate(processed, shares).$1;
      final first = cumulative - allocated;
      allocated = cumulative;
      rows('expenses').add({
        ...input,
        'id': uid(),
        'amount': amount,
        'due': statementDate(card, date, i),
        'rule': {...input.record('rule')},
        'shares': [first, amount - first],
        'estimated': false,
        'cardId': cardId,
        'purchaseId': purchaseId,
        'installment': '${i + 1}/$installments',
      });
    }
  }

  void payStatement(
    String cardId,
    String month,
    String who,
    int amount,
    String date,
  ) {
    final expenses = statement(cardId, month);
    if (amount <= 0 || amount > expenses.total((e) => e.amount - paid(e.id))) {
      throw const FormatException(
        'O pagamento excede o valor em falta na fatura.',
      );
    }
    final group = uid();
    var left = amount;
    for (final e in expenses) {
      final part = min(left, e.amount - paid(e.id));
      if (part > 0) recordPayment(e.id, who, part, date, group: group);
      left -= part;
    }
  }

  static Ledger demo([String? selected]) {
    final month = selected ?? currentMonth();
    final s = Ledger.empty(month: month, members: ['Vanessa', 'João']);
    s.household.addAll({
      'name': 'Casa de nós',
      'opening': [42000, 28000],
    });
    for (final (person, amount) in [('a', 180000), ('b', 120000)]) {
      s.addIncome({
        'person': person,
        'description': 'Ordenado · ${s.member(person)}',
        'amount': amount,
        'due': dayIn(month, 1),
        'receivedDate': earliest(dayIn(month, 1), today()),
        'estimated': false,
      }, recurring: true);
    }
    RowData bill(
      String title,
      int amount,
      int day,
      String category, {
      bool personal = false,
      String? project,
    }) => {
      'description': title,
      'amount': amount,
      'due': dayIn(month, day),
      'category': category,
      'scope': personal ? 'personal' : 'shared',
      'owner': 'a',
      'rule': personal ? splitRule('equal') : s.household.record('rule'),
      'estimated': ['Energia', 'Supermercado', 'Obras'].contains(category),
      'projectId': ?project,
    };
    final rent = s.addExpense(
      bill('Renda da casa', 100000, 5, 'Habitação'),
      recurring: true,
    );
    s.recordPayment(rent.id, 'a', 80000, earliest(dayIn(month, 5), today()));
    s.recordPayment(rent.id, 'b', 20000, earliest(dayIn(month, 5), today()));
    for (final (name, cost, day, category) in [
      ('Eletricidade', 6850, 15, 'Energia'),
      ('Água', 2840, 18, 'Água'),
      ('Internet + televisão', 3990, 22, 'Internet'),
      ('Supermercado', 28000, 25, 'Supermercado'),
    ]) {
      s.addExpense(bill(name, cost, day, category), recurring: true);
    }
    s.addExpense(
      bill('Passe de transportes', 4000, 12, 'Transportes', personal: true),
      recurring: true,
    );
    final card = uid();
    s.rows('cards').add({
      'id': card,
      'name': 'O nosso cartão',
      'owner': 'shared',
      'limit': 200000,
      'closingDay': 20,
      'dueDay': 5,
    });
    s.addPurchase(
      card,
      bill('Máquina de café', 24900, 2, 'Outros'),
      dayIn(month, 2),
      3,
    );
    s.rows('goals').add({
      'id': uid(),
      'name': 'Fundo de tranquilidade',
      'target': 600000,
      'monthly': 30000,
      'owner': 'shared',
      'start': month,
    });
    final project = uid();
    s.rows('projects').add({
      'id': project,
      'name': 'Dar vida à cozinha',
      'budget': 350000,
    });
    s.addExpense(
      bill('Projeto e medições', 12500, 28, 'Obras', project: project),
    );
    s.ensureMonth(addMonth(month, 2));
    return Ledger.fromJson(s.data);
  }
}

String statementDate(RowData card, String date, [int installment = 0]) {
  final month = yearMonth(date);
  final close = card.cents('closingDay');
  final due = card.cents('dueDay');
  final closeMonth = onOrBefore(date, dayIn(month, close))
      ? month
      : addMonth(month, 1);
  final offset = before(dayIn(closeMonth, close), dayIn(closeMonth, due))
      ? 0
      : 1;
  return dayIn(addMonth(closeMonth, offset + installment), due);
}
