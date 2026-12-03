part of 'workspace.dart';

extension _WorkspaceDashboard on _WorkspaceState {
  Widget _dashboard() {
    final summary = s.summarize(_month, perspective: _who);
    final expenses =
        s
            .active('expenses')
            .where(
              (e) =>
                  e.due.startsWith(_month) &&
                  (_who == 'joint' || e.shares.forPerson(_who) > 0),
            )
            .toList()
          ..sort((a, b) => a.due.compareTo(b.due));
    final listed = expenses.where(
      (e) => !_pendingOnly || s.paid(e.id) < e.amount,
    );
    final calendar = listed.where(
      (e) => _calendarDate == null || e.due == _calendarDate,
    );
    final cards = s.rows('cards').where(_visibleOwner).toList();
    final card = cards.identified(_cardId ?? '') ?? cards.firstOrNull;
    final incomes = s
        .active('incomes')
        .where((e) => _who == 'joint' || e['person'] == _who);
    bool actual(String date) =>
        date.startsWith(_month) && onOrBefore(date, today());
    final days = int.parse(endOf(_month).substring(8));
    final predictedIncome = _cumulative(
      days,
      incomes
          .where((e) => e.due.startsWith(_month))
          .map((e) => (e.due, e.amount)),
    );
    final predictedOut = _cumulative(
      days,
      expenses.map((e) => (e.due, s.expenseValue(e, _who))),
    );
    final actualIncome = _cumulative(
      days,
      incomes
          .where((e) => actual(e.optional('receivedDate') ?? ''))
          .map((e) => (e.str('receivedDate'), e.amount)),
    );
    final actualOut = _cumulative(
      days,
      s
          .rows('payments')
          .where(
            (e) =>
                actual(e.str('date')) &&
                (_who == 'joint' || e['person'] == _who),
          )
          .map((e) => (e.str('date'), e.amount)),
    );
    final scale = [
      1,
      predictedIncome.last,
      predictedOut.last,
      actualIncome.last,
      actualOut.last,
    ].reduce(max);
    final cardSelector = cards.length < 2
        ? null
        : _filter('Cartão na visão geral', card!.id, {
            for (final c in cards) c.id: c.str('name'),
          }, (id) => _update(() => _cardId = id));
    final primary = [
      _balance(summary),
      Panel(
        title: 'Despesas deste mês',
        subtitle: _who == 'joint'
            ? 'Responsabilidade do casal'
            : 'Responsabilidade de ${s.member(_who)}',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              children: [
                FilterChip(
                  label: const Text('Só por pagar'),
                  selected: _pendingOnly,
                  onSelected: (value) => _update(() => _pendingOnly = value),
                ),
                TextButton(
                  onPressed: () => _navigate(Area.bills),
                  child: const Text('Ver todas'),
                ),
              ],
            ),
            if (listed.isEmpty) const Empty('Sem despesas para esta seleção.'),
            for (final e in listed) _expenseLine(e),
          ],
        ),
      ),
    ];
    final secondary = [
      Panel(
        title: 'Entradas e despesas',
        child: Column(
          children: [
            _metric('Rendimentos previstos', summary.income, color: mint),
            Meter(
              summary.income / max(1, max(summary.income, summary.expenses)),
              color: mint,
              motion: _motion,
            ),
            const SizedBox(height: 8),
            _metric('Despesas previstas', summary.expenses, color: champagne),
            Meter(
              summary.expenses / max(1, max(summary.income, summary.expenses)),
              motion: _motion,
            ),
          ],
        ),
      ),
      _settlementPanel(),
      if (card != null)
        Panel(
          title: 'Cartões',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (cardSelector != null) ...[
                cardSelector,
                const SizedBox(height: 12),
              ],
              _cardArt(card),
              LedgerLine(
                title: 'Fatura do mês',
                amount: s.statement(card.id, _month).total((e) => e.amount),
                motion: _motion,
                onTap: () => _navigate(Area.cards, cardId: card.id),
              ),
            ],
          ),
        )
      else
        Panel(
          title: 'Cartões',
          child: Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: () => _edit('card'),
              icon: const Icon(Icons.add),
              label: const Text('Adicionar cartão'),
            ),
          ),
        ),
    ];
    return KeyedSubtree(
      key: ValueKey(_replay),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _columns(_revealPanels(primary, 0), _revealPanels(secondary, 1)),
          const SizedBox(height: 14),
          Panel(
            title: 'Evolução do mês',
            subtitle: 'Valores acumulados por dia',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: const Text('Previsto'),
                      selected: !_chartReal,
                      onSelected: (_) => _update(() => _chartReal = false),
                    ),
                    ChoiceChip(
                      label: const Text('Realizado'),
                      selected: _chartReal,
                      onSelected: (_) => _update(() => _chartReal = true),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                _columns(
                  [
                    _chart(
                      'Rendimentos',
                      _chartReal ? actualIncome : predictedIncome,
                      mint,
                      scale: scale,
                    ),
                  ],
                  [
                    _chart(
                      'Despesas',
                      _chartReal ? actualOut : predictedOut,
                      champagne,
                      scale: scale,
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Panel(
            title: 'Calendário de contas',
            subtitle: _calendarDate == null
                ? 'Vencimentos do mês'
                : dateLabel(_calendarDate!),
            action: IconButton(
              tooltip: 'Escolher data no calendário',
              onPressed: _pickCalendar,
              icon: const Icon(Icons.calendar_month_outlined),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (_calendarDate != null)
                  TextButton(
                    onPressed: () => _update(() => _calendarDate = null),
                    child: const Text('Todas as contas'),
                  ),
                TextButton.icon(
                  onPressed: () => _edit('expense'),
                  icon: const Icon(Icons.add),
                  label: const Text('Adicionar despesa'),
                ),
                if (calendar.isEmpty) const Empty('Sem contas para esta data.'),
                for (final item in calendar) _expenseLine(item),
              ],
            ),
          ),
          const SizedBox(height: 14),
          _columns(
            [
              Panel(
                title: 'Poupança',
                child: LedgerLine(
                  title: 'Plano deste mês',
                  amount: summary.planned,
                  motion: _motion,
                  onTap: () => _navigate(Area.savings),
                ),
              ),
            ],
            [
              Panel(
                title: 'Custos da casa',
                child: LedgerLine(
                  title: 'Habitação e serviços',
                  amount: summary.home,
                  motion: _motion,
                  onTap: () => _navigate(Area.home),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  List<Widget> _revealPanels(List<Widget> panels, int offset) {
    if (!_motion || MediaQuery.disableAnimationsOf(context)) return panels;
    return [
      for (final (index, panel) in panels.indexed)
        TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: Duration(milliseconds: 340 + (index + offset) * 95),
          curve: Interval(
            (index + offset) * .12,
            1,
            curve: Curves.easeOutCubic,
          ),
          child: panel,
          builder: (_, progress, content) => Opacity(
            opacity: progress,
            child: Transform.translate(
              offset: Offset(0, (1 - progress) * 14),
              child: content,
            ),
          ),
        ),
    ];
  }

  Widget _columns(List<Widget> main, List<Widget> secondary) => LayoutBuilder(
    builder: (context, size) {
      if (size.maxWidth < 710) return _stack([...main, ...secondary]);
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(flex: 6, child: _stack(main)),
          const SizedBox(width: 14),
          Expanded(flex: 5, child: _stack(secondary)),
        ],
      );
    },
  );

  Widget _stack(List<Widget> children) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final (i, item) in children.indexed) ...[
        if (i > 0) const SizedBox(height: 14),
        item,
      ],
    ],
  );

  Widget _balance(Summary summary) => Container(
    padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(22),
      border: Border.all(color: const Color(0xff755938)),
      gradient: const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xff483425), Color(0xff2d221b), Color(0xff201a16)],
      ),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(
              Icons.account_balance_wallet_outlined,
              color: champagne,
              size: 19,
            ),
            const SizedBox(width: 8),
            const Expanded(
              child: Text(
                'Saldo previsto',
                style: TextStyle(color: champagne, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
        Amount(
          summary.forecast,
          key: const ValueKey('forecast'),
          fullMotion: _motion,
          duration: const Duration(milliseconds: 750),
          style: Theme.of(context).textTheme.displayLarge?.copyWith(
            fontSize: 49,
            height: 1.1,
            letterSpacing: -2,
            color: summary.forecast < 0 ? rose : ivory,
          ),
        ),
        const SizedBox(height: 15),
        const Divider(),
        _metric('Saldo disponível', summary.available, color: mint),
        _metric('Despesas por pagar', summary.unpaid),
      ],
    ),
  );

  Widget _metric(String label, int amount, {Color color = ivory}) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: const TextStyle(color: muted, fontSize: 13),
          ),
        ),
        const SizedBox(width: 8),
        Flexible(
          child: Amount(
            amount,
            fullMotion: _motion,
            style: TextStyle(color: color, fontWeight: FontWeight.w700),
          ),
        ),
      ],
    ),
  );

  Widget _settlementPanel() {
    final cutoff = earliest(today(), endOf(_month));
    final credit = s.settlement(cutoff);
    final from = credit.$1 < 0 ? 'a' : 'b';
    return Panel(
      title: 'Acerto entre os dois',
      subtitle: 'Até ${dateLabel(cutoff)}',
      child: credit.$1 == 0
          ? const Row(
              children: [
                Icon(Icons.check_circle_outline, color: mint),
                SizedBox(width: 8),
                Expanded(child: Text('As contas estão certas.')),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${s.member(from)} → ${s.member(other(from))}',
                  style: const TextStyle(color: muted),
                ),
                const SizedBox(height: 3),
                Amount(
                  credit.$1.abs(),
                  fullMotion: _motion,
                  style: Theme.of(context).textTheme.headlineSmall
                      ?.copyWith(color: champagne),
                ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: () => _edit('transfer'),
                  icon: const Icon(Icons.swap_horiz_rounded),
                  label: const Text('Registar acerto'),
                ),
              ],
            ),
    );
  }

  Widget _expenseLine(RowData expense) {
    final pending = expense.amount - s.paid(expense.id);
    final state = pending == 0
        ? 'Pago'
        : before(expense.due, today())
        ? 'Em atraso'
        : s.paid(expense.id) > 0
        ? 'Parcial'
        : expense.flag('estimated')
        ? 'Estimado'
        : 'Por pagar';
    return LedgerLine(
      key: ValueKey(expense.id),
      leading: switch (expense['category']) {
        'Habitação' => Icons.home_outlined,
        'Água' => Icons.water_drop_outlined,
        'Energia' => Icons.bolt_outlined,
        'Internet' => Icons.wifi_rounded,
        _ => Icons.receipt_long_outlined,
      },
      title: expense.description,
      subtitle: '${dateLabel(expense.due)} · $state',
      amount: s.expenseValue(expense, _who),
      motion: _motion,
      onTap: () => _expenseDetail(expense),
    );
  }

  Future<void> _pickCalendar() async {
    final first = DateTime.parse('$_month-01');
    final last = DateTime.parse(endOf(_month));
    final initial = DateTime.parse(_calendarDate ?? '$_month-01');
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: first,
      lastDate: last,
    );
    if (picked != null && mounted) {
      _update(() => _calendarDate = dateIso(picked));
    }
  }

  List<int> _cumulative(int days, Iterable<(String, int)> entries) {
    final values = List.filled(days + 1, 0);
    for (final (date, amount) in entries) {
      values[int.parse(date.substring(8))] += amount;
    }
    for (var day = 1; day <= days; day++) {
      values[day] += values[day - 1];
    }
    return values;
  }

  Widget _chart(String title, List<int> values, Color color, {int? scale}) =>
      _DailyChart(
        title: title,
        values: values,
        month: _month,
        color: color,
        scale: scale,
        motion: _motion,
      );

  Widget _cardArt(RowData card) {
    final used = s.cardUsed(card.id);
    final limit = card.cents('limit');
    return Container(
      clipBehavior: Clip.antiAlias,
      padding: const EdgeInsets.all(17),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xff91adff)),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xff6385e6), Color(0xff2d51b5), Color(0xff1e377e)],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Expanded(
                child: Text(
                  'conta dois',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
              Icon(Icons.credit_card, color: Color(0xffd3e0ff)),
            ],
          ),
          const SizedBox(height: 14),
          const Align(
            alignment: Alignment.centerLeft,
            child: Icon(
              Icons.grid_view_rounded,
              color: Color(0xffd3e0ff),
              size: 22,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            card.str('name').toUpperCase(),
            style: const TextStyle(
              letterSpacing: 1.1,
              fontWeight: FontWeight.w600,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Text(
                  card['owner'] == 'shared'
                      ? s.members.join(' & ')
                      : s.member(card.str('owner')),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12),
                ),
              ),
              Flexible(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    const Text(
                      'LIMITE LIVRE',
                      style: TextStyle(fontSize: 9, letterSpacing: .8),
                    ),
                    Amount(limit - used, fullMotion: _motion),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _DailyChart extends StatefulWidget {
  const _DailyChart({
    required this.title,
    required this.values,
    required this.month,
    required this.color,
    this.scale,
    required this.motion,
  });
  final String title, month;
  final List<int> values;
  final Color color;
  final int? scale;
  final bool motion;
  @override
  State<_DailyChart> createState() => _DailyChartState();
}

class _DailyChartState extends State<_DailyChart> {
  int? _day;
  @override
  void didUpdateWidget(_DailyChart oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.month != widget.month) _day = null;
  }

  @override
  Widget build(BuildContext context) {
    final count = widget.values.length - 1;
    final day = _day ?? count;
    final bottom = min(0, widget.values.reduce(min));
    final top = max(1, widget.scale ?? widget.values.reduce(max));
    final motion = widget.motion && !MediaQuery.disableAnimationsOf(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(widget.title, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 4),
        Amount(
          widget.values[day],
          fullMotion: widget.motion,
          style: Theme.of(context).textTheme.headlineSmall
              ?.copyWith(color: widget.color),
        ),
        SizedBox(
          height: 104,
          width: double.infinity,
          child: TweenAnimationBuilder<double>(
            key: ValueKey((widget.month, widget.values.last, widget.scale)),
            duration: motion
                ? const Duration(milliseconds: 610)
                : Duration.zero,
            curve: Curves.easeOutCubic,
            tween: Tween(begin: 0, end: 1),
            builder: (context, progress, _) => CustomPaint(
              painter: _ChartPainter(
                widget.values,
                widget.color,
                bottom,
                top,
                progress,
                _day,
              ),
            ),
          ),
        ),
        Slider(
          value: day.toDouble(),
          min: 1,
          max: count.toDouble(),
          divisions: count - 1,
          label: dateLabel(dayIn(widget.month, day)),
          semanticFormatterCallback: (value) =>
              '${dateLabel(dayIn(widget.month, value.round()))}: '
              '${money(widget.values[value.round()])}',
          onChanged: (value) => setState(() => _day = value.round()),
        ),
        Text(
          '${dateLabel(dayIn(widget.month, day))} · Escala ${money(bottom)} a ${money(top)}',
          style: const TextStyle(color: muted, fontSize: 11),
        ),
      ],
    );
  }
}

class _ChartPainter extends CustomPainter {
  const _ChartPainter(
    this.values,
    this.color,
    this.bottom,
    this.top,
    this.progress,
    this.day,
  );
  final List<int> values;
  final Color color;
  final int bottom, top;
  final double progress;
  final int? day;
  @override
  void paint(Canvas canvas, Size size) {
    final range = top - bottom;
    double y(int value) => size.height - (value - bottom) / range * size.height;
    final grid = Paint()
      ..color = ruleLine
      ..strokeWidth = 1;
    for (final tick in [0.0, .25, .5, .75, 1.0]) {
      canvas.drawLine(
        Offset(0, size.height * tick),
        Offset(size.width, size.height * tick),
        grid,
      );
    }
    final line = Path();
    final area = Path();
    for (final (index, value) in values.indexed) {
      final x = index / (values.length - 1) * size.width;
      final point = y((value * progress).round());
      if (index == 0) {
        line.moveTo(x, point);
        area.moveTo(x, y(0));
      } else {
        line.lineTo(x, point);
      }
      area.lineTo(x, point);
    }
    area
      ..lineTo(size.width, y(0))
      ..close();
    final fill = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [color.withValues(alpha: .32), color.withValues(alpha: .05)],
      ).createShader(Offset.zero & size);
    canvas.drawPath(area, fill);
    canvas.drawPath(
      line,
      Paint()
        ..color = color
        ..strokeWidth = 2
        ..style = PaintingStyle.stroke,
    );
    if (day != null) {
      final x = day! / (values.length - 1) * size.width;
      canvas.drawCircle(
        Offset(x, y((values[day!] * progress).round())),
        4,
        Paint()..color = ivory,
      );
    }
  }

  @override
  bool shouldRepaint(_ChartPainter previous) =>
      values != previous.values ||
      color != previous.color ||
      day != previous.day ||
      progress != previous.progress ||
      top != previous.top ||
      bottom != previous.bottom;
}
