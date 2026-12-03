part of 'ledger.dart';

class Summary {
  const Summary({
    required this.income,
    required this.shared,
    required this.personal,
    required this.planned,
    required this.available,
    required this.forecast,
    required this.credit,
    required this.received,
    required this.estimated,
    required this.pendingIncome,
    required this.unpaid,
    required this.savingRemaining,
    required this.home,
  });
  final int income,
      shared,
      personal,
      planned,
      available,
      forecast,
      credit,
      received;
  final int estimated, pendingIncome, unpaid, savingRemaining, home;
  int get expenses => shared + personal;
}

typedef Flow = ({
  String id,
  String date,
  String description,
  String category,
  String person,
  int amount,
  bool realized,
  String type,
});

extension LedgerReports on Ledger {
  int expenseValue(RowData expense, String perspective) =>
      expense.shares.forView(perspective);

  Pair settlement([String? until]) {
    final cutoff = until ?? today();
    final credits = [0, 0];
    final paidByExpense = <String, int>{};
    for (final p in rows(
      'payments',
    ).where((p) => onOrBefore(p.str('date'), cutoff))) {
      credits[p['person'] == 'a' ? 0 : 1] += p.amount;
      paidByExpense.update(
        p.str('expenseId'),
        (v) => v + p.amount,
        ifAbsent: () => p.amount,
      );
    }
    for (final expense in active('expenses')) {
      final paidShares = allocate(
        paidByExpense[expense.id] ?? 0,
        expense.shares,
      );
      credits[0] -= paidShares.$1;
      credits[1] -= paidShares.$2;
    }
    for (final t in rows(
      'transfers',
    ).where((t) => onOrBefore(t.str('date'), cutoff))) {
      final index = t['from'] == 'a' ? 0 : 1;
      credits[index] += t.amount;
      credits[1 - index] -= t.amount;
    }
    return (credits[0], credits[1]);
  }

  int _planRemaining(
    RowData plan,
    String cutoff,
    bool Function(String) selected,
  ) {
    var total = 0;
    for (final person in people.where(selected)) {
      final contributions = rows('contributions').where(
        (c) =>
            c['goalId'] == plan['goalId'] &&
            c['person'] == person &&
            c.str('date').startsWith(plan.str('month')) &&
            onOrBefore(c.str('date'), cutoff),
      );
      total += max(
        0,
        plan.shares.forPerson(person) - contributions.total((c) => c.amount),
      );
    }
    return total;
  }

  Summary summarize(
    String month, {
    String perspective = 'joint',
    String? asOf,
  }) {
    final end = endOf(month);
    final cutoff = earliest(asOf ?? today(), end);
    bool selected(String p) => perspective == 'joint' || perspective == p;
    bool realized(RowData i) =>
        i['receivedDate'] != null && onOrBefore(i.str('receivedDate'), cutoff);
    final allIncomes = active('incomes')
        .where((i) => selected(i.str('person')));
    final incomes = allIncomes.where((i) => i.due.startsWith(month));
    final allExpenses = active('expenses');
    final relevant = allExpenses.where((e) => e.due.startsWith(month));
    final received = allIncomes.where(realized).total((i) => i.amount);
    final cashPaid = rows('payments')
        .where(
          (p) => onOrBefore(p.str('date'), cutoff) && selected(p.str('person')),
        )
        .total((p) => p.amount);
    final saved = rows('contributions')
        .where(
          (p) => onOrBefore(p.str('date'), cutoff) && selected(p.str('person')),
        )
        .total((p) => p.amount);
    final transfers = perspective == 'joint'
        ? 0
        : rows('transfers')
              .where((t) => onOrBefore(t.str('date'), cutoff))
              .total((t) => t['from'] == perspective ? -t.amount : t.amount);
    final opening = before(month, startMonth)
        ? 0
        : household.pair('opening').forView(perspective);
    final available = opening + received - cashPaid - saved + transfers;
    final pending = allIncomes
        .where((i) => onOrBefore(i.due, end) && !realized(i))
        .total((i) => i.amount);
    final unpaid = allExpenses
        .where((e) => onOrBefore(e.due, end))
        .total(
          (e) =>
              expenseValue(e, perspective) -
              allocate(paid(e.id, cutoff), e.shares).forView(perspective),
        );
    final plans = rows('plans');
    final remaining = plans
        .where((p) => onOrBefore(p.str('month'), month))
        .total((p) => _planRemaining(p, cutoff, selected));
    final credit = settlement(cutoff).forView(perspective);
    return Summary(
      income: incomes.total((i) => i.amount),
      shared: relevant
          .where((e) => e['scope'] == 'shared')
          .total((e) => expenseValue(e, perspective)),
      personal: relevant
          .where((e) => e['scope'] == 'personal')
          .total((e) => expenseValue(e, perspective)),
      planned: plans
          .where((p) => p['month'] == month)
          .total((p) => p.shares.forView(perspective)),
      available: available,
      forecast: available + pending - unpaid - remaining + credit,
      credit: credit,
      received: incomes.where(realized).total((i) => i.amount),
      estimated: incomes
          .where((i) => i.flag('estimated'))
          .total((i) => i.amount),
      pendingIncome: pending,
      unpaid: unpaid,
      savingRemaining: remaining,
      home: relevant
          .where((e) => homeCategories.contains(e['category']))
          .total((e) => expenseValue(e, perspective)),
    );
  }

  List<Flow> cashflow(String month, String perspective) {
    final cutoff = earliest(today(), endOf(month));
    bool selected(String p) => perspective == 'joint' || perspective == p;
    bool realized(String date) =>
        date.startsWith(month) && onOrBefore(date, cutoff);
    final flows = <Flow>[];
    for (final i in active('incomes').where((i) => selected(i.str('person')))) {
      final received =
          i['receivedDate'] != null &&
          onOrBefore(i.str('receivedDate'), cutoff);
      final date = received ? i.str('receivedDate') : i.due;
      if (date.startsWith(month)) {
        flows.add((
          id: i.id,
          date: date,
          description: i.description,
          category: 'Rendimento',
          person: i.str('person'),
          amount: i.amount,
          realized: received,
          type: 'Rendimento',
        ));
      }
    }
    final expenses = {for (final e in rows('expenses')) e.id: e};
    for (final p in rows(
      'payments',
    ).where((p) => realized(p.str('date')) && selected(p.str('person')))) {
      final e = expenses[p['expenseId']]!;
      flows.add((
        id: p.id,
        date: p.str('date'),
        description: e.description,
        category: e.str('category'),
        person: p.str('person'),
        amount: -p.amount,
        realized: true,
        type: e['cardId'] == null ? 'Pagamento' : 'Pagamento de cartão',
      ));
    }
    for (final e in active('expenses').where((e) => e.due.startsWith(month))) {
      final amount =
          expenseValue(e, perspective) -
          allocate(paid(e.id, cutoff), e.shares).forView(perspective);
      if (amount > 0) {
        flows.add((
          id: e.id,
          date: e.due,
          description: e.description,
          category: e.str('category'),
          person: e['scope'] == 'shared' ? 'joint' : e.str('owner'),
          amount: -amount,
          realized: false,
          type: 'Por pagar',
        ));
      }
    }
    for (final t in rows('transfers').where((t) => realized(t.str('date')))) {
      final from = t.str('from');
      flows.add((
        id: t.id,
        date: t.str('date'),
        description:
            'Acerto · ${member(from)} → ${member(other(from))} · ${money(t.amount)}',
        category: 'Transferência interna',
        person: 'joint',
        realized: true,
        type: 'Acerto',
        amount: perspective == 'joint'
            ? 0
            : perspective == from
            ? -t.amount
            : t.amount,
      ));
    }
    final goals = {for (final g in rows('goals')) g.id: g.str('name')};
    for (final c in rows(
      'contributions',
    ).where((c) => realized(c.str('date')) && selected(c.str('person')))) {
      flows.add((
        id: c.id,
        date: c.str('date'),
        description: goals[c['goalId']]!,
        category: 'Poupança',
        person: c.str('person'),
        amount: -c.amount,
        realized: true,
        type: 'Contribuição',
      ));
    }
    for (final p in rows('plans').where((p) => p['month'] == month)) {
      final amount = _planRemaining(p, cutoff, selected);
      if (amount > 0) {
        flows.add((
          id: p.id,
          date: endOf(month),
          description: goals[p['goalId']]!,
          category: 'Poupança',
          person: 'joint',
          amount: -amount,
          realized: false,
          type: 'Poupança planeada',
        ));
      }
    }
    return flows..sort((a, b) {
      final date = a.date.compareTo(b.date);
      return date == 0 ? a.description.compareTo(b.description) : date;
    });
  }

  String toCsv(Iterable<Flow> flows) {
    final rows = [
      [
        'Data',
        'Descrição',
        'Categoria',
        'Pessoa',
        'Montante EUR',
        'Estado',
        'Tipo',
      ],
      for (final f in flows)
        [
          dateLabel(f.date),
          f.description,
          f.category,
          f.person == 'joint' ? 'Casal' : member(f.person),
          moneyInput(f.amount),
          f.realized ? 'Realizado' : 'Previsto',
          f.type,
        ],
    ];
    String cell(String value, int column) {
      final safe = column != 4 && RegExp(r'^\s*[=+@-]').hasMatch(value)
          ? "'$value"
          : value;
      return '"${safe.replaceAll('"', '""')}"';
    }

    return '\uFEFF${rows.map((r) => r.indexed.map((e) => cell(e.$2, e.$1)).join(';')).join('\r\n')}';
  }
}
