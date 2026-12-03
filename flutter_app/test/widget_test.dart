import 'package:conta_a_dois/flutter_widgets.dart';
import 'package:conta_a_dois/ledger.dart';
import 'package:conta_a_dois/store.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';

import 'ledger_test.dart' show MemoryStore;

void main() {
  setUpAll(() => initializeDateFormatting('pt_PT'));

  Future<void> tap(WidgetTester tester, String label) async {
    await tester.tap(find.text(label).last);
    await tester.pumpAndSettle();
  }

  testWidgets('cria uma casa num ecrã móvel e reabre-a com os mesmos dados', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final store = MemoryStore();
    await tester.pumpWidget(ContaADois(store: store));
    await tester.pumpAndSettle();
    await tap(tester, 'Entrar');
    await tap(tester, 'Entrar');
    await tap(tester, 'Criar a nossa casa');
    await tap(tester, 'Configurar a casa');
    final input = find.byType(TextFormField);
    await tester.enterText(input.at(0), 'A nossa casa de teste');
    await tester.enterText(input.at(1), 'Vanessa');
    await tester.enterText(input.at(2), 'João');
    await tap(tester, 'Criar a nossa casa');
    expect(
      find.byKey(const ValueKey('forecast')),
      findsOneWidget,
      reason: tester
          .widgetList<Text>(find.byType(Text))
          .map((text) => text.data)
          .join(' | '),
    );
    expect((await store.load(Space.real))!.name, 'A nossa casa de teste');
    await tap(tester, 'Mais');
    await tap(tester, 'Rendimentos');
    await tap(tester, 'Adicionar rendimento');
    await tester.enterText(find.byType(TextFormField).at(1), '1800');
    await tap(tester, 'Guardar');
    expect(
      (await store.load(Space.real))!.rows('incomes').single.amount,
      180000,
    );
    await tap(tester, 'Início');
    expect(find.text('1.800,00 €'), findsWidgets);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(ContaADois(store: store));
    await tester.pumpAndSettle();
    await tap(tester, 'Entrar');
    await tap(tester, 'Entrar');
    await tap(tester, 'Abrir a nossa casa');
    expect(find.text('1.800,00 €'), findsWidgets);
  });

  testWidgets('demonstração separada e replay mantêm a perspetiva e filtros', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(1210, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final store = MemoryStore();
    await tester.pumpWidget(ContaADois(store: store));
    await tester.pumpAndSettle();
    await tap(tester, 'Experimentar demonstração');
    final dashboard = find.byKey(const ValueKey('forecast'));
    expect(
      dashboard,
      findsOneWidget,
      reason: tester
          .widgetList<Text>(find.byType(Text))
          .map((text) => text.data)
          .join(' | '),
    );
    await tap(tester, 'Vanessa');
    await tap(tester, 'Só por pagar');
    await tester.tap(find.byTooltip('Repetir animação de entrada'));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<ChoiceChip>(find.widgetWithText(ChoiceChip, 'Vanessa'))
          .selected,
      isTrue,
    );
    expect(
      tester
          .widget<FilterChip>(find.widgetWithText(FilterChip, 'Só por pagar'))
          .selected,
      isTrue,
    );
    await tester.tap(find.byTooltip('Reduzir movimento'));
    await tester.pumpAndSettle();
    expect(await store.reducedMotion(), isTrue);
    expect(await store.load(Space.real), isNull);
    expect(await store.load(Space.demo), isNotNull);
  });

  testWidgets('corrige e desfaz um pagamento parcial numa conta', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final store = MemoryStore();
    final demo = Ledger.demo();
    final expense = demo
        .rows('expenses')
        .firstWhere((item) => item.description == 'Eletricidade');
    await store.save(Space.demo, demo, null);
    await tester.pumpWidget(ContaADois(store: store));
    await tester.pumpAndSettle();
    await tap(tester, 'Experimentar demonstração');
    await tap(tester, 'Contas');
    final bill = find.text('Eletricidade');
    await tester.ensureVisible(bill);
    await tester.pumpAndSettle();
    await tap(tester, 'Eletricidade');
    await tap(tester, 'Registar pagamento');
    await tester.enterText(find.byType(TextFormField).first, '12,34');
    await tap(tester, 'Guardar');
    expect((await store.load(Space.demo))!.paid(expense.id), 1234);

    await tap(tester, 'Eletricidade');
    await tap(tester, 'Vanessa · 12,34 €');
    await tap(tester, 'Corrigir pagamento');
    await tester.enterText(find.byType(TextFormField).first, '21,00');
    await tap(tester, 'Guardar');
    expect((await store.load(Space.demo))!.paid(expense.id), 2100);

    await tap(tester, 'Eletricidade');
    await tap(tester, 'Vanessa · 21,00 €');
    await tap(tester, 'Desfazer pagamento');
    await tap(tester, 'Remover registo');
    expect((await store.load(Space.demo))!.paid(expense.id), 0);
    expect(
      (await store.load(Space.demo))!.rows('expenses'),
      hasLength(demo.rows('expenses').length),
    );
  });
}
