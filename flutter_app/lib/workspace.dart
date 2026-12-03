import 'dart:math';

import 'package:material_ui/material_ui.dart' hide Flow;

import 'design.dart';
import 'editor.dart';
import 'exchange.dart';
import 'ledger.dart';
import 'store.dart';

part 'workspace_dashboard.dart';
part 'workspace_views.dart';
part 'workspace_edits.dart';

enum Area {
  overview('Visão geral', Icons.space_dashboard_outlined),
  bills('Contas a pagar', Icons.event_note_outlined),
  income('Rendimentos', Icons.south_west_rounded),
  cards('Cartões', Icons.credit_card_rounded),
  flow('Fluxo de caixa', Icons.swap_horiz_rounded),
  home('Custos da casa', Icons.home_outlined),
  savings('Poupança', Icons.savings_outlined),
  projects('Obras e projetos', Icons.construction_outlined),
  settings('Definições', Icons.settings_outlined);

  const Area(this.title, this.icon);
  final String title;
  final IconData icon;
}

class Workspace extends StatefulWidget {
  const Workspace({super.key, required this.store, required this.space});
  final LedgerStore store;
  final Space space;
  @override
  State<Workspace> createState() => _WorkspaceState();
}

class _WorkspaceState extends State<Workspace> {
  final _scaffold = GlobalKey<ScaffoldState>();
  late final _scroll = ScrollController();
  Ledger? _ledger;
  String? _rawSnapshot;
  Object? _failure;
  bool _loading = true, _saving = false, _reduced = false, _conflict = false;
  var _month = currentMonth();
  var _who = 'joint';
  var _area = Area.overview;
  var _query = '';
  var _replay = 0;
  String? _cardId;
  var _pendingOnly = false;
  var _chartReal = false;
  String? _calendarDate;
  var _billPerson = 'all', _billCategory = 'all', _billState = 'all';
  var _includePast = false;
  var _flowState = 'all', _flowType = 'all';
  var _flowShown = 30;

  bool get _demo => widget.space == Space.demo;
  bool get _motion => !_reduced;
  Ledger get s => _ledger!;
  String get _spaceKey => widget.store.key(widget.space);
  String get _scheduled => _month == currentMonth() ? today() : '$_month-01';
  String get _actual => earliest(today(), endOf(_month));
  Map<String, String> get _people => {'a': s.members[0], 'b': s.members[1]};
  Map<String, String> get _owners => {'shared': 'Partilhado', ..._people};

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load({bool keepMonth = false}) async {
    setState(() {
      _loading = true;
      _failure = null;
    });
    try {
      final persisted = await widget.store.read(_spaceKey);
      _rawSnapshot = persisted;
      var ledger = persisted == null ? null : Ledger.decode(persisted);
      final reduced = await widget.store.reducedMotion();
      if (_demo && ledger == null) {
        try {
          ledger = await widget.store.save(Space.demo, Ledger.demo(), null);
        } on RevisionConflict {
          ledger = await widget.store.load(Space.demo);
        }
      }
      var selected = keepMonth ? _month : currentMonth();
      if (ledger != null) {
        final last = addMonth(ledger.startMonth, 119);
        if (before(selected, ledger.startMonth)) selected = ledger.startMonth;
        if (before(last, selected)) selected = last;
        final draft = ledger.copy()..ensureMonth(selected);
        if (draft.encode() != ledger.encode()) {
          ledger = await widget.store.save(
            widget.space,
            draft,
            ledger.revision,
          );
        }
      }
      if (!mounted) return;
      setState(() {
        _ledger = ledger;
        _month = selected;
        _reduced = reduced;
        _loading = false;
        _rawSnapshot = ledger?.encode();
        _conflict = false;
      });
    } catch (error) {
      if (mounted) {
        setState(() {
          _failure = error;
          _loading = false;
        });
      }
    }
  }

  Future<void> _commit(
    void Function(Ledger) change, {
    String? month,
    String? notice = 'Alteração guardada.',
  }) async {
    if (_saving) {
      throw const FormatException('Aguarda enquanto os dados são guardados.');
    }
    final current = _ledger;
    final draft = current?.copy() ?? Ledger.empty(month: month);
    setState(() => _saving = true);
    try {
      change(draft);
      draft.ensureMonth(month ?? _month);
      final saved = await widget.store.save(
        widget.space,
        draft,
        current?.revision,
      );
      if (!mounted) return;
      setState(() {
        _ledger = saved;
        _rawSnapshot = saved.encode();
        if (month != null) _month = month;
      });
      if (notice != null) _notice(notice);
    } on RevisionConflict {
      if (mounted) setState(() => _conflict = true);
      rethrow;
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _update(VoidCallback update) => setState(update);

  void _notice(String text) => ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(text), behavior: SnackBarBehavior.floating),
  );

  void _navigate(Area area, {String? cardId}) {
    if (area == _area && cardId == null) return;
    setState(() {
      _area = area;
      _query = '';
      _flowShown = 30;
      if (cardId != null) _cardId = cardId;
    });
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  Future<void> _selectMonth(String selected) async {
    if (_saving || selected == _month) return;
    final current = s;
    final last = addMonth(current.startMonth, 119);
    if (before(selected, current.startMonth) || before(last, selected)) {
      throw FormatException(
        'Escolhe um mês entre ${monthLabel(current.startMonth)} e ${monthLabel(last)}.',
      );
    }
    final draft = current.copy()..ensureMonth(selected);
    if (draft.encode() == current.encode()) {
      setState(() {
        _month = selected;
        _calendarDate = null;
      });
    } else {
      await _commit((_) {}, month: selected, notice: null);
      if (mounted) setState(() => _calendarDate = null);
    }
  }

  Future<void> _stepMonth(int step) async {
    try {
      await _selectMonth(addMonth(_month, step));
    } catch (error) {
      if (mounted) _notice(errorMessage(error));
    }
  }

  Future<void> _pickMonth() => openEditor(
    context,
    title: 'Escolher mês',
    submit: 'Abrir mês',
    fields: [Field('month', 'Mês', _month, kind: FieldKind.month)],
    save: (v) => _selectMonth(valueOf(v, 'month')),
  );

  Future<void> _setMotion(bool reduced) async {
    setState(() => _reduced = reduced);
    try {
      await widget.store.setReducedMotion(reduced);
    } catch (error) {
      if (mounted) _notice(errorMessage(error));
    }
  }

  bool _matches(Iterable<String> parts) =>
      parts.join(' ').toLowerCase().contains(_query.trim().toLowerCase());

  bool _visibleExpense(RowData e) =>
      _who == 'joint' ||
      e.shares.forPerson(_who) != 0 ||
      s
          .rows('payments')
          .any((p) => p['expenseId'] == e.id && p['person'] == _who);

  bool _visibleOwner(RowData row) =>
      _who == 'joint' || ['shared', _who].contains(row['owner']);

  Widget _body() => switch (_area) {
    Area.overview => _dashboard(),
    Area.bills => _bills(),
    Area.income => _income(),
    Area.cards => _cards(),
    Area.flow => _cashflow(),
    Area.home => _home(),
    Area.savings => _savings(),
    Area.projects => _projects(),
    Area.settings => _settings(),
  };

  Widget _drawer({required bool permanent}) {
    Widget content = ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Brand(),
        const SizedBox(height: 16),
        Text(
          _ledger?.name ?? 'A nossa casa',
          style: const TextStyle(color: muted),
        ),
        const SizedBox(height: 20),
        for (final area in Area.values)
          ListTile(
            leading: Icon(area.icon, size: 20),
            title: Text(area.title),
            selected: _area == area,
            selectedTileColor: raised,
            selectedColor: champagne,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
            onTap: () {
              if (!permanent) Navigator.pop(context);
              _navigate(area);
            },
          ),
        const Divider(height: 30),
        ListTile(
          leading: const Icon(Icons.logout_rounded),
          title: const Text('Voltar à entrada'),
          onTap: () => Navigator.pushNamedAndRemoveUntil(
            context,
            '/login',
            (_) => false,
          ),
        ),
      ],
    );
    if (permanent) {
      return SizedBox(
        width: 218,
        child: Material(color: espresso, child: content),
      );
    }
    return Drawer(
      backgroundColor: espresso,
      child: SafeArea(child: content),
    );
  }

  Widget _mobileNav() => NavigationBar(
    backgroundColor: espresso,
    indicatorColor: raised,
    selectedIndex: switch (_area) {
      Area.overview => 0,
      Area.bills => 1,
      Area.flow => 2,
      _ => 4,
    },
    destinations: const [
      NavigationDestination(
        icon: Icon(Icons.space_dashboard_outlined),
        label: 'Início',
      ),
      NavigationDestination(
        icon: Icon(Icons.event_note_outlined),
        label: 'Contas',
      ),
      NavigationDestination(
        icon: Icon(Icons.swap_horiz_rounded),
        label: 'Fluxo',
      ),
      NavigationDestination(icon: Icon(Icons.add_rounded), label: 'Adicionar'),
      NavigationDestination(icon: Icon(Icons.menu_rounded), label: 'Mais'),
    ],
    onDestinationSelected: (choice) {
      switch (choice) {
        case 0:
          _navigate(Area.overview);
        case 1:
          _navigate(Area.bills);
        case 2:
          _navigate(Area.flow);
        case 3:
          _quickAdd();
        case 4:
          _scaffold.currentState?.openEndDrawer();
      }
    },
  );

  List<Widget> _motionActions() => [
    IconButton(
      tooltip: 'Repetir animação de entrada',
      onPressed: _motion && !MediaQuery.disableAnimationsOf(context)
          ? () => setState(() => _replay++)
          : null,
      icon: const Icon(Icons.replay_rounded),
    ),
    IconButton(
      tooltip: _reduced ? 'Ativar movimento' : 'Reduzir movimento',
      onPressed: () => _setMotion(!_reduced),
      icon: Icon(
        _reduced
            ? Icons.motion_photos_off_outlined
            : Icons.motion_photos_on_outlined,
      ),
    ),
  ];

  Widget _header(bool wide) {
    final last = addMonth(s.startMonth, 119);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (_demo)
          Padding(
            padding: const EdgeInsets.only(bottom: 13),
            child: Wrap(
              spacing: 9,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                const LabelPill('Demonstração'),
                TextButton(
                  onPressed: () => Navigator.pushNamed(context, '/app'),
                  child: const Text('Abrir a nossa casa'),
                ),
              ],
            ),
          ),
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          spacing: 12,
          runSpacing: 10,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Semantics(
              header: true,
              child: Text(
                _area.title,
                style: Theme.of(context).textTheme.headlineLarge
                    ?.copyWith(letterSpacing: -.8),
              ),
            ),
            if (_area != Area.settings)
              DecoratedBox(
                decoration: BoxDecoration(
                  color: panelColor,
                  border: Border.all(color: ruleLine),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      tooltip: 'Mês anterior',
                      onPressed: _saving || _month == s.startMonth
                          ? null
                          : () => _stepMonth(-1),
                      icon: const Icon(Icons.chevron_left),
                    ),
                    TextButton(
                      onPressed: _pickMonth,
                      child: Text(monthLabel(_month)),
                    ),
                    IconButton(
                      tooltip: 'Mês seguinte',
                      onPressed: _saving || _month == last
                          ? null
                          : () => _stepMonth(1),
                      icon: const Icon(Icons.chevron_right),
                    ),
                  ],
                ),
              ),
            if (wide)
              FilledButton.icon(
                onPressed: _quickAdd,
                label: const Text('Adicionar'),
                icon: const Icon(Icons.add),
              ),
          ],
        ),
        if (_conflict)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              children: [
                const Text(
                  'Os dados mudaram noutra janela.',
                  style: TextStyle(color: rose),
                ),
                OutlinedButton(
                  onPressed: () => _load(keepMonth: true),
                  child: const Text('Recarregar'),
                ),
              ],
            ),
          ),
        if (_area != Area.settings) ...[
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 5,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              for (final person in ['joint', ...people])
                ChoiceChip(
                  label: Text(s.member(person)),
                  selected: _who == person,
                  onSelected: (_) => setState(() {
                    _who = person;
                    _cardId = null;
                    _flowShown = 30;
                  }),
                ),
              if (wide && _area == Area.overview) ..._motionActions(),
            ],
          ),
        ],
        if (![Area.overview, Area.settings].contains(_area)) ...[
          const SizedBox(height: 12),
          TextField(
            key: ValueKey(_area),
            onChanged: (value) => setState(() {
              _query = value;
              _flowShown = 30;
            }),
            decoration: const InputDecoration(
              labelText: 'Pesquisar nesta área',
              prefixIcon: Icon(Icons.search),
            ),
          ),
        ],
        const SizedBox(height: 18),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading || _failure != null || _ledger == null) {
      return Scaffold(
        appBar: AppBar(title: const Brand()),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Padding(
                padding: const EdgeInsets.all(22),
                child: _loading
                    ? const CircularProgressIndicator()
                    : Panel(
                        title: _failure == null
                            ? 'Criar a nossa casa'
                            : 'A casa não abriu',
                        subtitle: _failure == null
                            ? 'Indiquem os nomes e o saldo com que querem começar.'
                            : errorMessage(_failure!),
                        child: Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: [
                            if (_failure == null)
                              FilledButton(
                                onPressed: _create,
                                child: const Text('Configurar a casa'),
                              )
                            else
                              FilledButton(
                                onPressed: _load,
                                child: const Text('Tentar novamente'),
                              ),
                            OutlinedButton(
                              onPressed: _restore,
                              child: const Text('Restaurar backup'),
                            ),
                            if (_rawSnapshot != null && _failure != null)
                              TextButton(
                                onPressed: () => _exportBackup(_rawSnapshot!),
                                child: const Text('Exportar dados atuais'),
                              ),
                            TextButton(
                              onPressed: () => Navigator.pushReplacementNamed(
                                context,
                                '/login',
                              ),
                              child: const Text('Voltar à entrada'),
                            ),
                          ],
                        ),
                      ),
              ),
            ),
          ),
        ),
      );
    }
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 1030;
        return Scaffold(
          key: _scaffold,
          appBar: wide
              ? null
              : AppBar(
                  title: const Brand(),
                  actions: [
                    if (_area == Area.overview) ..._motionActions(),
                    IconButton(
                      icon: const Icon(Icons.more_horiz_rounded),
                      tooltip: 'Abrir navegação',
                      onPressed: () => _scaffold.currentState?.openEndDrawer(),
                    ),
                  ],
                ),
          endDrawer: wide ? null : _drawer(permanent: false),
          bottomNavigationBar: wide ? null : _mobileNav(),
          body: SafeArea(
            child: Row(
              children: [
                if (wide) ...[
                  _drawer(permanent: true),
                  const VerticalDivider(width: 1),
                ],
                Expanded(
                  child: Scrollbar(
                    controller: _scroll,
                    child: ListView(
                      controller: _scroll,
                      padding: EdgeInsets.fromLTRB(
                        wide ? 28 : 15,
                        16,
                        wide ? 28 : 15,
                        24,
                      ),
                      children: [_header(wide), _body()],
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _create() => openEditor(
    context,
    title: 'Criar a nossa casa',
    submit: 'Criar a nossa casa',
    fields: [
      textField('name', 'Nome do agregado', 'A nossa casa'),
      textField('a', 'Primeira pessoa'),
      textField('b', 'Segunda pessoa'),
      Field('month', 'Mês inicial', currentMonth(), kind: FieldKind.month),
      amountField('openA', 'Saldo da primeira pessoa (€)', 0),
      amountField('openB', 'Saldo da segunda pessoa (€)', 0),
    ],
    save: (v) => _commit(
      (n) {
        if (before(currentMonth(), v['month']!)) {
          throw const FormatException(
            'O mês inicial não pode estar no futuro.',
          );
        }
        n.household.addAll({
          'name': v['name'],
          'members': [v['a'], v['b']],
          'opening': [
            parseMoney(v['openA']!, allowNegative: true),
            parseMoney(v['openB']!, allowNegative: true),
          ],
        });
      },
      month: v['month'],
      notice: 'A casa está pronta.',
    ),
  );

  Future<void> _restore() async {
    try {
      final expected = await widget.store.read(_spaceKey);
      final backup = await pickBackup();
      if (backup == null || !mounted) return;
      final count = backup.rows('expenses').length;
      await openEditor(
        context,
        title: 'Restaurar esta cópia?',
        detail:
            '«${backup.name}» · $count despesas. O backup substitui os dados do espaço aberto.',
        submit: 'Substituir e restaurar',
        fields: const [],
        save: (_) async {
          final restored = await widget.store.restore(
            widget.space,
            backup,
            expectedSnapshot: expected,
          );
          if (!mounted) return;
          setState(() {
            _ledger = restored;
            _rawSnapshot = restored.encode();
            _month = restored.startMonth;
            _who = 'joint';
            _cardId = null;
            _failure = null;
            _conflict = false;
          });
          _notice('Backup restaurado.');
        },
      );
    } catch (error) {
      if (mounted) _notice(errorMessage(error));
    }
  }

  Future<void> _exportBackup(String data) async {
    try {
      await exportFile(
        'conta-a-dois-${widget.space.name}-${today()}.json',
        data,
        'application/json',
      );
    } catch (error) {
      if (mounted) _notice(errorMessage(error));
    }
  }

  Future<void> _quickAdd() async {
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: panelColor,
      showDragHandle: true,
      useSafeArea: true,
      builder: (context) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
          children: [
            for (final (id, title, icon) in [
              ('expense', 'Adicionar despesa', Icons.receipt_long_outlined),
              ('income', 'Adicionar rendimento', Icons.south_west_rounded),
              ('card', 'Adicionar cartão', Icons.credit_card_rounded),
              ('goal', 'Novo objetivo de poupança', Icons.savings_outlined),
              ('project', 'Novo projeto', Icons.construction_outlined),
            ])
              ListTile(
                leading: Icon(icon, color: champagne),
                title: Text(title),
                onTap: () => Navigator.pop(context, id),
              ),
          ],
        ),
      ),
    );
    if (!mounted || action == null) return;
    await _edit(action);
  }
}
