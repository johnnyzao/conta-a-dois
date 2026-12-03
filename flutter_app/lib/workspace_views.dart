part of 'workspace.dart';

extension _WorkspaceViews on _WorkspaceState {
  Widget _filter(
    String label,
    String value,
    Map<String, String> options,
    ValueChanged<String> change,
  ) => DropdownButtonFormField<String>(
    key: ValueKey((label, value, options.length)),
    initialValue: options.containsKey(value) ? value : options.keys.first,
    isExpanded: true,
    dropdownColor: raised,
    decoration: InputDecoration(labelText: label),
    items: [
      for (final e in options.entries)
        DropdownMenuItem(
          value: e.key,
          child: Text(e.value, overflow: TextOverflow.ellipsis),
        ),
    ],
    onChanged: (value) {
      if (value != null) change(value);
    },
  );

  Widget _filters(List<Widget> controls) => LayoutBuilder(
    builder: (context, size) {
      final columns = size.maxWidth >= 700
          ? 3
          : size.maxWidth >= 390
          ? 2
          : 1;
      return Wrap(
        spacing: 10,
        runSpacing: 10,
        children: [
          for (final control in controls)
            SizedBox(
              width: (size.maxWidth - (columns - 1) * 10) / columns,
              child: control,
            ),
        ],
      );
    },
  );

  Widget _add(String label, VoidCallback action) => Align(
    alignment: Alignment.centerLeft,
    child: FilledButton.icon(
      onPressed: action,
      icon: const Icon(Icons.add_rounded),
      label: Text(label),
    ),
  );

  Widget _income() {
    final active =
        s
            .active('incomes')
            .where(
              (row) =>
                  row.due.startsWith(_month) &&
                  (_who == 'joint' || row['person'] == _who),
            )
            .toList()
          ..sort((a, b) => a.due.compareTo(b.due));
    final entries = active.where(
      (i) => _matches([i.description, s.member(i.str('person'))]),
    );
    final summary = s.summarize(_month, perspective: _who);
    return _stack([
      Panel(
        title: 'Rendimentos do mês',
        child: Column(
          children: [
            _metric('Previstos', summary.income, color: champagne),
            _metric('Recebidos', summary.received, color: mint),
            _metric('Estimados', summary.estimated),
          ],
        ),
      ),
      Panel(
        title: 'Entradas',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _add('Adicionar rendimento', () => _edit('income')),
            const SizedBox(height: 6),
            if (entries.isEmpty)
              const Empty('Sem rendimentos para esta seleção.'),
            for (final i in entries)
              LedgerLine(
                key: ValueKey(i.id),
                title: i.description,
                subtitle:
                    '${s.member(i.str('person'))} · ${dateLabel(i.due)} · '
                    '${i['receivedDate'] != null
                        ? 'Recebido'
                        : i.flag('estimated')
                        ? 'Estimado'
                        : 'Por receber'}',
                leading: Icons.south_west_rounded,
                amount: i.amount,
                motion: _motion,
                onTap: () => _incomeDetail(i),
              ),
          ],
        ),
      ),
    ]);
  }

  Widget _bills() {
    final categories = {
      ...homeCategories,
      ...s.active('expenses').map((e) => e.str('category')),
    }.toList()..sort();
    final expenses = s.active('expenses').where((e) {
      final month = yearMonth(e.due);
      final paid = s.paid(e.id);
      final state = paid == e.amount
          ? 'paid'
          : paid > 0
          ? 'partial'
          : before(e.due, today())
          ? 'late'
          : e.flag('estimated')
          ? 'estimated'
          : 'pending';
      return (month == _month ||
              (_includePast && before(month, _month) && paid < e.amount)) &&
          _visibleExpense(e) &&
          (_billPerson == 'all' || e.shares.forPerson(_billPerson) > 0) &&
          (_billCategory == 'all' || e['category'] == _billCategory) &&
          (_billState == 'all' ||
              _billState == state ||
              (_billState == 'unpaid' && paid < e.amount)) &&
          _matches([e.description, e.str('category'), dateLabel(e.due)]);
    }).toList()..sort((a, b) => a.due.compareTo(b.due));
    final days = <String, List<RowData>>{};
    for (final exp in expenses) {
      days.putIfAbsent(exp.due, () => []).add(exp);
    }
    return _stack([
      _add('Adicionar despesa', () => _edit('expense')),
      _filters([
        _filter('Filtrar por pessoa', _billPerson, {
          'all': 'Todas',
          ..._people,
        }, (value) => _update(() => _billPerson = value)),
        _filter('Filtrar por categoria', _billCategory, {
          'all': 'Todas',
          for (final c in categories) c: c,
        }, (value) => _update(() => _billCategory = value)),
        _filter('Filtrar por estado', _billState, const {
          'all': 'Todos',
          'unpaid': 'Por pagar ou parciais',
          'pending': 'Pendente',
          'partial': 'Parcial',
          'paid': 'Pago',
          'late': 'Em atraso',
          'estimated': 'Estimado',
        }, (value) => _update(() => _billState = value)),
      ]),
      SwitchListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 4),
        title: const Text('Incluir pendentes anteriores'),
        value: _includePast,
        onChanged: (value) => _update(() => _includePast = value),
      ),
      if (days.isEmpty)
        const Panel(child: Empty('Sem contas para esta seleção.')),
      for (final day in days.entries)
        Panel(
          title: dateLabel(day.key),
          child: Column(children: [for (final e in day.value) _expenseLine(e)]),
        ),
    ]);
  }

  Widget _cards() {
    final cards = s
        .rows('cards')
        .where((c) => _visibleOwner(c) && _matches([c.str('name')]))
        .toList();
    final card = cards.identified(_cardId ?? '') ?? cards.firstOrNull;
    if (card == null) {
      return Panel(
        title: 'Cartões',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Empty('Sem cartões para esta seleção.'),
            _add('Adicionar cartão', () => _edit('card')),
          ],
        ),
      );
    }

    final cardId = card.id;
    final statement = s.statement(cardId, _month);
    final total = statement.total((e) => e.amount);
    final paid = statement.total((e) => s.paid(e.id));
    final used = s.cardUsed(cardId);
    final future =
        s
            .active('expenses')
            .where(
              (e) => e['cardId'] == cardId && before(_month, yearMonth(e.due)),
            )
            .toList()
          ..sort((a, b) => a.due.compareTo(b.due));
    final upcoming = <String, int>{};
    for (final part in future) {
      upcoming.update(
        yearMonth(part.due),
        (sum) => sum + part.amount,
        ifAbsent: () => part.amount,
      );
    }
    return _stack([
      _add('Adicionar cartão', () => _edit('card')),
      if (cards.length > 1)
        _filter('Selecionar cartão', cardId, {
          for (final c in cards) c.id: c.str('name'),
        }, (value) => _update(() => _cardId = value)),
      _columns(
        [
          Panel(
            title: card.str('name'),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _cardArt(card),
                const SizedBox(height: 12),
                Meter(
                  used / card.cents('limit'),
                  color: const Color(0xff91adff),
                  motion: _motion,
                ),
                _metric('Limite utilizado', used),
                _metric('Limite total', card.cents('limit')),
                Text(
                  'Fecho ao dia ${card.cents('closingDay')} · vencimento ao dia ${card.cents('dueDay')}',
                  style: const TextStyle(color: muted),
                ),
                Wrap(
                  spacing: 8,
                  children: [
                    TextButton(
                      onPressed: () => _edit('purchase', target: cardId),
                      child: const Text('Adicionar compra'),
                    ),
                    TextButton(
                      onPressed: () => _edit('card', id: cardId),
                      child: const Text('Editar cartão'),
                    ),
                    TextButton(
                      onPressed: () => _delete('card', cardId),
                      child: const Text('Remover cartão'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
        [
          Panel(
            title: 'Fatura de ${monthLabel(_month, short: true)}',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _metric('Total da fatura', total),
                _metric('Pago', paid, color: mint),
                _metric('Por pagar', total - paid, color: champagne),
                if (paid < total)
                  _add(
                    'Pagar fatura',
                    () => _edit('statement', target: cardId),
                  ),
                if (statement.isEmpty)
                  const Empty('Sem compras a vencer neste mês.'),
                for (final e in statement)
                  LedgerLine(
                    title: e.description,
                    subtitle:
                        '${dateLabel(e.due)} · Prestação ${e['installment'] ?? 'única'}',
                    amount: e.amount,
                    motion: _motion,
                    onTap: () => _expenseDetail(e),
                  ),
              ],
            ),
          ),
        ],
      ),
      Panel(
        title: 'Próximas faturas',
        child: Column(
          children: [
            if (upcoming.isEmpty) const Empty('Sem faturas futuras.'),
            for (final bill in upcoming.entries)
              LedgerLine(
                title: monthLabel(bill.key),
                amount: bill.value,
                motion: _motion,
                onTap: () async {
                  try {
                    await _selectMonth(bill.key);
                  } catch (error) {
                    if (mounted) _notice(errorMessage(error));
                  }
                },
              ),
          ],
        ),
      ),
      Panel(
        title: 'Prestações futuras',
        child: Column(
          children: [
            if (future.isEmpty) const Empty('Sem prestações futuras.'),
            for (final e in future)
              LedgerLine(
                title: e.description,
                subtitle:
                    '${dateLabel(e.due)} · ${e['installment'] ?? 'única'}',
                amount: e.amount,
                motion: _motion,
                onTap: () => _expenseDetail(e),
              ),
          ],
        ),
      ),
    ]);
  }

  Widget _home() {
    final summary = s.summarize(_month, perspective: _who);
    final target = s.household.cents('homeTarget');
    final ratio = summary.income > 0 ? summary.home / summary.income : null;
    final rows = s
        .active('expenses')
        .where(
          (e) =>
              e.due.startsWith(_month) &&
              homeCategories.contains(e['category']) &&
              _visibleExpense(e),
        );
    final visible = rows.where(
      (e) => _matches([e.description, e.str('category')]),
    );
    return _stack([
      Panel(
        title: 'Peso da casa no orçamento',
        subtitle: ratio == null
            ? 'Sem rendimento previsto para calcular o peso da casa.'
            : '${(ratio * 100).toStringAsFixed(1).replaceAll('.', ',')}% do rendimento · meta $target%',
        child: Column(
          children: [
            if (ratio != null)
              Meter(
                ratio,
                color: ratio * 100 > target ? rose : mint,
                motion: _motion,
              ),
            _metric('Custos da casa', summary.home, color: champagne),
            _metric('Rendimentos', summary.income),
            for (final category in homeCategories)
              _metric(
                category,
                rows
                    .where((e) => e['category'] == category)
                    .total((e) => s.expenseValue(e, _who)),
              ),
          ],
        ),
      ),
      Panel(
        title: 'Contas da casa',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _add('Adicionar custo da casa', () => _edit('expense')),
            if (visible.isEmpty) const Empty('Sem custos para esta seleção.'),
            for (final e in visible) _expenseLine(e),
          ],
        ),
      ),
    ]);
  }

  Widget _savings() {
    final goals = s
        .rows('goals')
        .where((g) => _visibleOwner(g) && _matches([g.str('name')]));
    final contributions =
        s
            .rows('contributions')
            .where(
              (c) =>
                  c.str('date').startsWith(_month) &&
                  (_who == 'joint' || c['person'] == _who) &&
                  _matches([
                    s.rows('goals').identified(c.str('goalId'))!.str('name'),
                    s.member(c.str('person')),
                  ]),
            )
            .toList()
          ..sort((a, b) => b.str('date').compareTo(a.str('date')));
    return _stack([
      _add('Novo objetivo de poupança', () => _edit('goal')),
      if (goals.isEmpty)
        const Panel(child: Empty('Sem objetivos para esta seleção.')),
      for (final goal in goals) _goal(goal),
      Panel(
        title: 'Contribuições deste mês',
        child: Column(
          children: [
            if (contributions.isEmpty)
              const Empty('Ainda não há contribuições para esta seleção.'),
            for (final c in contributions)
              LedgerLine(
                title: s.rows('goals').identified(c.str('goalId'))!.str('name'),
                subtitle:
                    '${s.member(c.str('person'))} · ${dateLabel(c.str('date'))}',
                amount: c.amount,
                motion: _motion,
                onTap: () => _details('Contribuição', money(c.amount), [
                  _detailAction(
                    'Corrigir contribuição',
                    () => _edit('contribution', id: c.id),
                  ),
                  _detailAction(
                    'Desfazer contribuição',
                    () => _delete('contribution', c.id),
                  ),
                ]),
              ),
          ],
        ),
      ),
    ]);
  }

  Widget _goal(RowData goal) {
    final total = s
        .rows('contributions')
        .where(
          (c) => c['goalId'] == goal.id && onOrBefore(c.str('date'), today()),
        )
        .total((c) => c.amount);
    final target = goal.cents('target');
    final plan = s
        .rows('plans')
        .where((p) => p['goalId'] == goal.id && p['month'] == _month)
        .firstOrNull;
    return Panel(
      title: goal.str('name'),
      subtitle: goal['owner'] == 'shared'
          ? 'Objetivo partilhado'
          : s.member(goal.str('owner')),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _metric('Já poupado', total, color: mint),
          _metric('Valor-alvo', target),
          Meter(total / target, color: mint, motion: _motion),
          if (plan != null) ...[
            _metric('Plano do mês', plan.shares.forView(_who)),
            if (_who == 'joint')
              for (final owner in people)
                _metric(s.member(owner), plan.shares.forPerson(owner)),
          ],
          Wrap(
            spacing: 8,
            children: [
              TextButton(
                onPressed: () => _edit('contribution', target: goal.id),
                child: const Text('Registar contribuição'),
              ),
              if (plan != null)
                TextButton(
                  onPressed: () => _edit('plan', id: plan.id),
                  child: const Text('Ajustar este mês'),
                ),
              TextButton(
                onPressed: () => _edit('goal', id: goal.id),
                child: const Text('Editar objetivo'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _projects() {
    final projects = s
        .rows('projects')
        .where(
          (p) => _matches([
            p.str('name'),
            ...s
                .active('expenses')
                .where((e) => e['projectId'] == p.id)
                .map((e) => e.description),
          ]),
        );
    return _stack([
      _add('Novo projeto', () => _edit('project')),
      if (projects.isEmpty)
        const Panel(child: Empty('Sem projetos de obras para esta seleção.')),
      for (final p in projects) _project(p),
    ]);
  }

  Widget _project(RowData project) {
    final expenses = s
        .active('expenses')
        .where((e) => e['projectId'] == project.id);
    final budget = project.cents('budget');
    final total = expenses.total((e) => e.amount);
    final paid = expenses.total((e) => s.paid(e.id));
    return Panel(
      title: project.str('name'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _metric('Orçamento', budget),
          _metric('Comprometido', total, color: champagne),
          _metric('Pago', paid, color: mint),
          _metric(
            'Margem',
            budget - total,
            color: budget < total ? rose : ivory,
          ),
          Meter(
            total / budget,
            color: budget < total ? rose : champagne,
            motion: _motion,
          ),
          Wrap(
            spacing: 8,
            children: [
              TextButton(
                onPressed: () => _edit('expense', target: project.id),
                child: const Text('Adicionar despesa ao projeto'),
              ),
              TextButton(
                onPressed: () => _edit('project', id: project.id),
                child: const Text('Editar projeto'),
              ),
            ],
          ),
          if (expenses.isEmpty)
            const Empty('Este projeto ainda não tem despesas.'),
          for (final e in expenses) _expenseLine(e),
        ],
      ),
    );
  }

  Widget _cashflow() {
    final all = s.cashflow(_month, _who);
    final typeOptions = {for (final f in all) f.type: f.type};
    final rows = all
        .where(
          (f) =>
              (_flowState == 'all' ||
                  (_flowState == 'realized') == f.realized) &&
              (_flowType == 'all' ||
                  !typeOptions.containsKey(_flowType) ||
                  f.type == _flowType) &&
              _matches([
                f.description,
                f.category,
                f.type,
                s.member(f.person),
                dateLabel(f.date),
              ]),
        )
        .toList();
    final income = rows
        .where((f) => f.amount > 0)
        .fold<int>(0, (sum, f) => sum + f.amount);
    final out = rows
        .where((f) => f.amount < 0)
        .fold<int>(0, (sum, f) => sum - f.amount);
    final days = int.parse(endOf(_month).substring(8));
    final transfers = s
        .rows('transfers')
        .where(
          (t) =>
              t.str('date').startsWith(_month) &&
              _matches([
                s.member(t.str('from')),
                s.member(other(t.str('from'))),
                'Acerto',
              ]),
        );
    return _stack([
      _filters([
        _filter(
          'Estado',
          _flowState,
          const {
            'all': 'Todos',
            'realized': 'Realizado',
            'expected': 'Previsto',
          },
          (value) => _update(() {
            _flowState = value;
            _flowShown = 30;
          }),
        ),
        _filter(
          'Tipo de movimento',
          _flowType,
          {'all': 'Todos', ...typeOptions},
          (value) => _update(() {
            _flowType = value;
            _flowShown = 30;
          }),
        ),
      ]),
      Panel(
        title: 'Movimento do mês',
        child: Column(
          children: [
            _metric('Entradas', income, color: mint),
            _metric('Saídas', out, color: champagne),
            _metric(
              'Variação líquida',
              income - out,
              color: income < out ? rose : mint,
            ),
            const SizedBox(height: 8),
            _chart(
              'Saldo dos movimentos',
              _cumulative(days, rows.map((flow) => (flow.date, flow.amount))),
              champagne,
            ),
          ],
        ),
      ),
      Panel(
        title: 'Movimentos',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                onPressed: () async {
                  try {
                    await exportFile(
                      'conta-a-dois-$_month.csv',
                      s.toCsv(rows),
                      'text/csv',
                    );
                  } catch (error) {
                    if (mounted) _notice(errorMessage(error));
                  }
                },
                label: const Text('Exportar CSV'),
                icon: const Icon(Icons.download_rounded),
              ),
            ),
            if (rows.isEmpty) const Empty('Sem movimentos para esta seleção.'),
            for (final f in rows.take(_flowShown))
              LedgerLine(
                title: f.description,
                subtitle:
                    '${dateLabel(f.date)} · ${f.type} · ${f.realized ? 'Realizado' : 'Previsto'}',
                amount: f.amount,
                motion: _motion,
              ),
            if (rows.length > _flowShown)
              TextButton(
                onPressed: () => _update(() => _flowShown += 30),
                child: const Text('Mostrar mais movimentos'),
              ),
          ],
        ),
      ),
      _settlementPanel(),
      Panel(
        title: 'Histórico de acertos',
        child: Column(
          children: [
            if (transfers.isEmpty)
              const Empty('Sem acertos para esta seleção.'),
            for (final t in transfers)
              LedgerLine(
                title:
                    '${s.member(t.str('from'))} → ${s.member(other(t.str('from')))}',
                subtitle: dateLabel(t.str('date')),
                amount: t.amount,
                motion: _motion,
                onTap: () => _details(
                  'Transferência de acerto',
                  '${dateLabel(t.str('date'))} · ${money(t.amount)}',
                  [
                    _detailAction(
                      'Corrigir acerto',
                      () => _edit('transfer', id: t.id),
                    ),
                    _detailAction(
                      'Desfazer acerto',
                      () => _delete('transfer', t.id),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    ]);
  }

  Widget _settings() => _stack([
    Panel(
      title: s.name,
      subtitle: s.members.join(' & '),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LedgerLine(
            title: 'Dados da casa',
            subtitle: ruleNames[s.household.record('rule').str('kind')],
            onTap: () => _edit('settings'),
          ),
          LedgerLine(
            title: 'Saldo inicial',
            subtitle: 'Antes dos movimentos de ${monthLabel(s.startMonth)}',
            amount: s.household.pair('opening').forView('joint'),
            motion: _motion,
            onTap: () => _edit('opening'),
          ),
        ],
      ),
    ),
    Panel(
      title: 'Dados locais',
      subtitle: 'Usa o backup JSON para levar a casa para outro dispositivo.',
      child: Column(
        children: [
          LedgerLine(
            title: 'Exportar backup',
            leading: Icons.download_rounded,
            onTap: () => _exportBackup(s.encode()),
          ),
          LedgerLine(
            title: 'Restaurar backup',
            leading: Icons.restore_rounded,
            onTap: _restore,
          ),
          LedgerLine(
            title: 'Recarregar dados',
            leading: Icons.refresh_rounded,
            onTap: () => _load(keepMonth: true),
          ),
        ],
      ),
    ),
    Panel(
      title: 'Preferências',
      child: Column(
        children: [
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: _reduced,
            onChanged: _setMotion,
            title: const Text('Reduzir movimento'),
          ),
          LedgerLine(
            title: _demo ? 'Abrir a nossa casa' : 'Abrir demonstração',
            leading: Icons.open_in_new_rounded,
            onTap: () => Navigator.pushReplacementNamed(
              context,
              _demo ? '/app' : '/app/demo',
            ),
          ),
        ],
      ),
    ),
  ]);
}
