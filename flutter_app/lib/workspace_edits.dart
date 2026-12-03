part of 'workspace.dart';

extension _WorkspaceEdits on _WorkspaceState {
  Future<void> _edit(String kind, {String? id, String? target}) {
    final collection = switch (kind) {
      'income' => 'incomes',
      'expense' => 'expenses',
      'payment' => 'payments',
      'transfer' => 'transfers',
      'card' => 'cards',
      'goal' => 'goals',
      'plan' => 'plans',
      'contribution' => 'contributions',
      'project' => 'projects',
      _ => null,
    };
    final existing = id == null || collection == null
        ? null
        : s.rows(collection).identified(id);
    final editing = existing != null;
    String title;
    String? detail;
    late List<Field> fields;
    late void Function(Ledger, FormData) change;

    Field who(String key, String label, [String? first]) => choiceField(
      key,
      label,
      _people,
      first ?? (_who == 'joint' ? 'a' : _who),
    );

    void upsert(Ledger next, RowData data, {List<String> remove = const []}) {
      final records = next.rows(collection!);
      if (existing == null) {
        records.add({'id': uid(), ...data});
      } else {
        final record = records.identified(existing.id)!;
        record.addAll(data);
        for (final key in remove) {
          if (!data.containsKey(key)) record.remove(key);
        }
      }
    }

    final rule = existing?['rule'] as RowData? ?? s.household.record('rule');
    switch (kind) {
      case 'income':
        title = editing ? 'Editar rendimento' : 'Adicionar rendimento';
        detail = editing
            ? 'Esta alteração afeta apenas esta ocorrência.'
            : null;
        fields = [
          textField(
            'description',
            'Descrição',
            existing?.description ?? 'Ordenado',
          ),
          who('person', 'A quem pertence?', existing?.optional('person')),
          amountField('amount', 'Montante (€)', existing?.amount),
          dateField('due', 'Data prevista', existing?.due ?? _scheduled),
          toggleField(
            'received',
            'Já foi recebido',
            initial: existing?['receivedDate'] != null,
          ),
          dateField(
            'receivedDate',
            'Data de recebimento',
            existing?.optional('receivedDate') ?? _actual,
            when: (v) => checked(v, 'received'),
          ),
          toggleField(
            'estimated',
            'Montante estimado',
            initial: existing?.flag('estimated') ?? false,
          ),
          if (!editing) toggleField('recurring', 'Repetir todos os meses'),
        ];
        change = (n, v) {
          final received = checked(v, 'received') ? v['receivedDate'] : null;
          if (received != null) n.assertActual(received);
          final input = {
            'description': v['description']!,
            'person': v['person']!,
            'amount': euros(v),
            'due': v['due']!,
            'estimated': checked(v, 'estimated'),
            'receivedDate': ?received,
          };
          if (editing) {
            upsert(n, input, remove: ['receivedDate']);
          } else {
            n.addIncome(input, recurring: checked(v, 'recurring'));
          }
        };
      case 'expense':
      case 'purchase':
        final purchase = kind == 'purchase';
        title = purchase
            ? 'Adicionar compra'
            : editing
            ? 'Editar despesa'
            : 'Adicionar despesa';
        detail = editing
            ? 'A divisão desta ocorrência só muda quando confirmas o recálculo.'
            : null;
        final category =
            existing?.optional('category') ??
            (target != null && !purchase
                ? 'Obras'
                : purchase
                ? 'Outros'
                : 'Habitação');
        final card = purchase ? s.rows('cards').identified(target!)! : null;
        fields = [
          textField('description', 'Descrição', existing?.description ?? ''),
          amountField('amount', 'Montante (€)', existing?.amount),
          dateField(
            'due',
            purchase ? 'Data da compra' : 'Vencimento',
            existing?.due ?? _scheduled,
          ),
          if (purchase) numberField('installments', 'Número de prestações', 1),
          choiceField('category', 'Categoria', {
            for (final item in {...categories, category}) item: item,
          }, category),
          choiceField('scope', 'Tipo de despesa', {
            'shared': 'Partilhada',
            'personal': 'Pessoal',
          }, existing?.optional('scope') ?? 'shared'),
          choiceField(
            'owner',
            'De quem é a despesa?',
            _people,
            existing?.optional('owner') ?? (_who == 'joint' ? 'a' : _who),
            when: (v) => v['scope'] == 'personal',
          ),
          ...splitFields(s, rule, when: (v) => v['scope'] == 'shared'),
          if (!purchase) ...[
            choiceField('project', 'Projeto de obras', {
              '': 'Sem projeto',
              for (final p in s.rows('projects')) p.id: p.str('name'),
            }, existing?.optional('projectId') ?? target ?? ''),
            toggleField(
              'estimated',
              'Montante estimado',
              initial: existing?.flag('estimated') ?? false,
            ),
            if (!editing) toggleField('recurring', 'Repetir todos os meses'),
            if (editing)
              toggleField(
                'recalculate',
                'Recalcular a responsabilidade desta ocorrência',
                hint:
                    '${s.members.first}: ${money(existing.shares.$1)} · ${s.members.last}: ${money(existing.shares.$2)}',
              ),
          ],
        ];
        change = (n, v) {
          final scope = v['scope']!;
          final date = v['due']!;
          final project = v['project'];
          final input = {
            'description': v['description']!,
            'amount': euros(v),
            'due': date,
            'category': v['category']!,
            'scope': scope,
            'owner': scope == 'personal'
                ? v['owner']!
                : existing?.optional('owner') ?? 'a',
            'rule': scope == 'shared' ? readRule(v) : rule,
            'estimated': checked(v, 'estimated'),
            if (project != null && project.isNotEmpty) 'projectId': project,
          };
          if (purchase) {
            n.addPurchase(card!.id, input, date, integer(v, 'installments'));
          } else if (!editing) {
            n.addExpense(input, recurring: checked(v, 'recurring'));
          } else {
            final old = existing;
            if (input.amount < n.paid(old.id)) {
              throw const FormatException(
                'O total não pode ficar abaixo do valor que já foi pago.',
              );
            }
            final recalculate = checked(v, 'recalculate');
            final oldRule = old.record('rule');
            final newRule = input.record('rule');
            final changed =
                [
                  'amount',
                  'scope',
                  'owner',
                ].any((key) => input[key] != old[key]) ||
                oldRule['kind'] != newRule['kind'] ||
                (['percent', 'fixed'].contains(newRule['kind']) &&
                    oldRule['a'] != newRule['a']);
            if (changed && !recalculate) {
              throw const FormatException(
                'Confirma o recálculo para alterar o montante ou a divisão.',
              );
            }
            upsert(
              n,
              {
                ...input,
                'shares':
                    (recalculate
                            ? n.sharesFor(input, yearMonth(date))
                            : old.shares)
                        .json,
              },
              remove: ['projectId'],
            );
          }
        };
      case 'payment':
        final expense = s
            .rows('expenses')
            .identified(existing?.optional('expenseId') ?? target!)!;
        final remaining = expense.amount - s.paid(expense.id);
        title = editing ? 'Corrigir pagamento' : 'Registar pagamento';
        detail = '${expense.description} · ${money(remaining)} por pagar.';
        fields = [
          who('person', 'Quem pagou?', existing?.optional('person')),
          amountField('amount', 'Montante (€)', existing?.amount ?? remaining),
          dateField(
            'date',
            'Data do pagamento',
            existing?.optional('date') ?? _actual,
          ),
        ];
        change = (n, v) {
          if (existing != null) {
            n.rows('payments').removeWhere((p) => p.id == existing.id);
          }
          n.recordPayment(
            expense.id,
            v['person']!,
            euros(v),
            v['date']!,
            group: existing?.optional('groupId'),
          );
        };
      case 'transfer':
        final credit = s.settlement();
        final from = credit.$1 < 0 ? 'a' : 'b';
        title = editing
            ? 'Corrigir acerto'
            : 'Registar transferência de acerto';
        detail = 'Regista apenas depois de fazeres a transferência.';
        fields = [
          who('from', 'Quem transferiu?', existing?.optional('from') ?? from),
          amountField(
            'amount',
            'Montante (€)',
            existing?.amount ?? max(0, -credit.forPerson(from)),
          ),
          dateField(
            'date',
            'Data da transferência',
            existing?.optional('date') ?? today(),
          ),
        ];
        change = (n, v) {
          if (existing != null) {
            n.rows('transfers').removeWhere((t) => t.id == existing.id);
          }
          n.recordSettlement(v['from']!, euros(v), v['date']!);
        };
      case 'card':
        title = editing ? 'Editar cartão' : 'Adicionar cartão';
        fields = [
          textField('name', 'Nome do cartão', existing?.optional('name') ?? ''),
          choiceField(
            'owner',
            'Titularidade',
            _owners,
            existing?.optional('owner') ?? 'shared',
          ),
          amountField('limit', 'Limite (€)', existing?.cents('limit')),
          numberField(
            'closingDay',
            'Dia de fecho',
            existing?.cents('closingDay') ?? 20,
          ),
          numberField(
            'dueDay',
            'Dia de vencimento',
            existing?.cents('dueDay') ?? 5,
          ),
        ];
        change = (n, v) {
          final limit = euros(v, 'limit');
          if (existing != null && limit < n.cardUsed(existing.id)) {
            throw const FormatException(
              'O limite não pode ser inferior ao montante utilizado.',
            );
          }
          upsert(n, {
            'name': v['name']!,
            'owner': v['owner']!,
            'limit': limit,
            'closingDay': integer(v, 'closingDay'),
            'dueDay': integer(v, 'dueDay'),
          });
        };
      case 'statement':
        final remaining = s
            .statement(target!, _month)
            .total((e) => e.amount - s.paid(e.id));
        title = 'Pagar fatura';
        fields = [
          who('person', 'Quem pagou?'),
          amountField('amount', 'Montante (€)', remaining),
          dateField('date', 'Data do pagamento', _actual),
        ];
        change = (n, v) =>
            n.payStatement(target, _month, v['person']!, euros(v), v['date']!);
      case 'goal':
        title = editing ? 'Editar objetivo' : 'Criar objetivo de poupança';
        fields = [
          textField(
            'name',
            'Para que estão a poupar?',
            existing?.optional('name') ?? '',
          ),
          amountField('target', 'Valor-alvo (€)', existing?.cents('target')),
          amountField(
            'monthly',
            'Plano mensal (€)',
            existing?.cents('monthly') ?? 0,
          ),
          choiceField(
            'owner',
            'Quem contribui?',
            _owners,
            existing?.optional('owner') ?? 'shared',
          ),
        ];
        change = (n, v) => upsert(n, {
          'name': v['name']!,
          'target': euros(v, 'target'),
          'monthly': euros(v, 'monthly'),
          'owner': v['owner']!,
          'start': existing?.optional('start') ?? _month,
        });
      case 'plan':
        title = 'Ajustar plano deste mês';
        fields = [
          for (final p in people)
            amountField(p, '${s.member(p)} (€)', existing!.shares.forPerson(p)),
        ];
        change = (n, v) => upsert(n, {
          'shares': [euros(v, 'a'), euros(v, 'b')],
        });
      case 'contribution':
        title = editing ? 'Corrigir contribuição' : 'Registar contribuição';
        fields = [
          choiceField(
            'goal',
            'Objetivo',
            {for (final g in s.rows('goals')) g.id: g.str('name')},
            existing?.optional('goalId') ?? target ?? s.rows('goals').first.id,
          ),
          who('person', 'Quem contribuiu?', existing?.optional('person')),
          amountField('amount', 'Montante (€)', existing?.amount),
          dateField(
            'date',
            'Data da transferência',
            existing?.optional('date') ?? _actual,
          ),
        ];
        change = (n, v) {
          n.assertActual(v['date']!);
          upsert(n, {
            'goalId': v['goal']!,
            'person': v['person']!,
            'amount': euros(v),
            'date': v['date']!,
          });
        };
      case 'project':
        title = editing ? 'Editar projeto de obras' : 'Criar projeto de obras';
        fields = [
          textField(
            'name',
            'Nome do projeto',
            existing?.optional('name') ?? '',
          ),
          amountField('budget', 'Orçamento (€)', existing?.cents('budget')),
        ];
        change = (n, v) =>
            upsert(n, {'name': v['name']!, 'budget': euros(v, 'budget')});
      case 'settings':
        title = 'A nossa casa';
        fields = [
          textField('name', 'Nome do agregado', s.name),
          textField('a', 'Primeira pessoa', s.members[0]),
          textField('b', 'Segunda pessoa', s.members[1]),
          ...splitFields(s, rule, general: true),
          numberField(
            'homeTarget',
            'Meta de habitação (%)',
            s.household.cents('homeTarget'),
          ),
        ];
        change = (n, v) => n.household.addAll({
          'name': v['name']!,
          'members': [v['a'], v['b']],
          'rule': readRule(v),
          'homeTarget': integer(v, 'homeTarget'),
        });
      case 'opening':
        title = 'Saldo no início';
        detail =
            'Dinheiro disponível antes dos movimentos de ${monthLabel(s.startMonth)}.';
        fields = [
          for (final p in people)
            amountField(
              p,
              '${s.member(p)} (€)',
              s.household.pair('opening').forPerson(p),
            ),
        ];
        change = (n, v) => n.household['opening'] = [
          for (final p in people) parseMoney(v[p]!, allowNegative: true),
        ];
      default:
        throw ArgumentError.value(kind, 'kind');
    }

    return openEditor(
      context,
      title: title,
      detail: detail,
      fields: fields,
      save: (v) => _commit((n) => change(n, v)),
    );
  }

  Future<void> _delete(String kind, String id) async {
    final title = switch (kind) {
      'series' => 'Terminar recorrência?',
      'income' => 'Remover rendimento?',
      'expense' => 'Remover despesa?',
      'purchase' => 'Remover compra e prestações?',
      'payment' => 'Desfazer pagamento?',
      'transfer' => 'Desfazer acerto?',
      'contribution' => 'Desfazer contribuição?',
      'card' => 'Remover cartão?',
      _ => 'Remover registo?',
    };
    await openEditor(
      context,
      title: title,
      fields: const [],
      detail: kind == 'series'
          ? 'As ocorrências futuras sem pagamentos são removidas a partir do próximo mês.'
          : 'Os saldos serão recalculados.',
      submit: kind == 'series' ? 'Terminar série' : 'Remover registo',
      save: (_) => _commit((n) {
        switch (kind) {
          case 'series':
            n.stopSeries(id, _month);
          case 'income':
            n.rows('incomes').identified(id)!['voided'] = true;
          case 'expense':
            final e = n.rows('expenses').identified(id)!;
            if (n.paid(e.id) > 0) {
              throw const FormatException(
                'Esta despesa tem pagamentos. Desfaz primeiro os pagamentos.',
              );
            }
            if (e['cardId'] != null) {
              throw const FormatException('Remove a compra na área Cartões.');
            }
            e['voided'] = true;
          case 'purchase':
            final parts = n
                .rows('expenses')
                .where((part) => part['purchaseId'] == id);
            if (parts.any((p) => n.paid(p.id) > 0)) {
              throw const FormatException(
                'A compra tem pagamentos. Desfaz primeiro os pagamentos das prestações.',
              );
            }
            for (final p in parts) {
              p['voided'] = true;
            }
          case 'payment':
            n.rows('payments').removeWhere((p) => p.id == id);
          case 'transfer':
            n.rows('transfers').removeWhere((p) => p.id == id);
          case 'contribution':
            n.rows('contributions').removeWhere((p) => p.id == id);
          case 'card':
            if (n.rows('expenses').any((e) => e['cardId'] == id)) {
              throw const FormatException(
                'Este cartão tem histórico e deve ser conservado.',
              );
            }
            n.rows('cards').removeWhere((c) => c.id == id);
        }
      }),
    );
  }

  void _incomeDetail(RowData row) {
    _details(
      row.description,
      '${s.member(row.str('person'))} · ${money(row.amount)} · ${dateLabel(row.due)}',
      [
        ListTile(
          title: Text(
            row['receivedDate'] == null
                ? 'Marcar recebido'
                : 'Marcar por receber',
          ),
          leading: const Icon(Icons.task_alt),
          onTap: () => _afterDetails(() async {
            if (row['receivedDate'] != null) {
              try {
                await _commit(
                  (n) => n
                      .rows('incomes')
                      .identified(row.id)!
                      .remove('receivedDate'),
                );
              } catch (error) {
                if (mounted) _notice(errorMessage(error));
              }
            } else {
              if (!mounted) return;
              await openEditor(
                context,
                title: 'Marcar rendimento recebido',
                fields: [dateField('date', 'Data de recebimento', _actual)],
                save: (v) => _commit((n) {
                  n.assertActual(v['date']!);
                  n.rows('incomes').identified(row.id)!['receivedDate'] =
                      v['date']!;
                }),
              );
            }
          }),
        ),
        _detailAction('Editar rendimento', () => _edit('income', id: row.id)),
        if (row['seriesId'] != null)
          _detailAction(
            'Terminar recorrência',
            () => _delete('series', row.str('seriesId')),
          ),
        _detailAction('Remover rendimento', () => _delete('income', row.id)),
      ],
    );
  }

  void _expenseDetail(RowData row) {
    final left = row.amount - s.paid(row.id);
    final related = s.rows('payments').where((r) => r['expenseId'] == row.id);
    _details(
      row.description,
      '${row.str('category')} · ${dateLabel(row.due)} · ${money(row.amount)}\n'
      '${s.members.first} ${money(row.shares.$1)} · ${s.members.last} ${money(row.shares.$2)}\n'
      '${money(s.paid(row.id))} pagos · ${money(left)} por pagar',
      [
        if (left > 0)
          _detailAction(
            'Registar pagamento',
            () => _edit('payment', target: row.id),
          ),
        for (final p in related)
          ExpansionTile(
            title: Text('${s.member(p.str('person'))} · ${money(p.amount)}'),
            subtitle: Text(dateLabel(p.str('date'))),
            children: [
              _detailAction(
                'Corrigir pagamento',
                () => _edit('payment', id: p.id),
              ),
              _detailAction(
                'Desfazer pagamento',
                () => _delete('payment', p.id),
              ),
            ],
          ),
        if (row['cardId'] == null)
          _detailAction('Editar despesa', () => _edit('expense', id: row.id)),
        if (row['seriesId'] != null)
          _detailAction(
            'Terminar recorrência',
            () => _delete('series', row.str('seriesId')),
          ),
        if (row['cardId'] == null)
          _detailAction('Remover despesa', () => _delete('expense', row.id)),
        if (row['purchaseId'] != null)
          _detailAction(
            'Remover compra e prestações',
            () => _delete('purchase', row.str('purchaseId')),
          ),
      ],
    );
  }

  Widget _detailAction(String title, VoidCallback action) => ListTile(
    title: Text(title),
    trailing: const Icon(Icons.chevron_right_rounded),
    onTap: () => _afterDetails(action),
  );

  void _afterDetails(VoidCallback action) {
    Navigator.pop(context);
    action();
  }

  void _details(String title, String description, List<Widget> actions) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: panelColor,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (context) => ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * .84,
        ),
        child: SafeArea(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(14, 0, 14, 16),
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      description,
                      style: const TextStyle(color: muted, height: 1.5),
                    ),
                  ],
                ),
              ),
              ...actions,
            ],
          ),
        ),
      ),
    );
  }
}
