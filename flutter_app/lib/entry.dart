import 'dart:math' show min, pi, sin;

import 'package:material_ui/material_ui.dart';

import 'design.dart';
import 'exchange.dart';
import 'store.dart';

const _portrait = 'assets/retrato-a-dois.jpeg';

Widget _portraitPanel({required bool compact, bool caption = false}) => Hero(
  tag: 'portrait',
  child: Material(
    color: caption ? espresso : const Color(0xffa49a8d),
    borderRadius: BorderRadius.circular(24),
    clipBehavior: Clip.antiAlias,
    child: Stack(
      fit: StackFit.expand,
      children: [
        if (caption)
          Image.asset(
            _portrait,
            fit: BoxFit.cover,
            alignment: const Alignment(0, -.86),
          )
        else
          LayoutBuilder(
            builder: (context, size) {
              final side = min(
                size.maxWidth,
                size.maxHeight * (compact ? 1.0 : .73),
              );
              return Center(
                child: SizedBox.square(
                  dimension: side,
                  child: ShaderMask(
                    blendMode: BlendMode.dstIn,
                    shaderCallback: (rect) => const LinearGradient(
                      colors: [
                        Colors.transparent,
                        Colors.black,
                        Colors.black,
                        Colors.transparent,
                      ],
                      stops: [0, .10, .90, 1],
                    ).createShader(rect),
                    child: Image.asset(_portrait, fit: BoxFit.contain),
                  ),
                ),
              );
            },
          ),
        if (caption)
          const Align(
            alignment: Alignment.bottomLeft,
            child: Padding(
              padding: EdgeInsets.all(14),
              child: LabelPill('Vanessa e João'),
            ),
          ),
      ],
    ),
  ),
);

class LandingScreen extends StatelessWidget {
  const LandingScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) {
          final wide = constraints.maxWidth >= 890;
          final intro = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Dividam as despesas da casa.',
                style: Theme.of(context).textTheme.displayLarge?.copyWith(
                  fontSize: wide ? 67 : 49,
                  height: .99,
                  letterSpacing: -2.5,
                ),
              ),
              const SizedBox(height: 19),
              const Text(
                'Juntam-se os rendimentos, dividem-se as despesas e fica claro quem tem de acertar.',
                style: TextStyle(fontSize: 18, color: muted, height: 1.45),
              ),
              const SizedBox(height: 26),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  FilledButton.icon(
                    onPressed: () => Navigator.pushNamed(context, '/login'),
                    icon: const Icon(Icons.arrow_forward_rounded),
                    label: const Text('Entrar'),
                  ),
                  TextButton(
                    onPressed: () => Navigator.pushNamed(context, '/app/demo'),
                    child: const Text('Experimentar demonstração'),
                  ),
                ],
              ),
            ],
          );
          final story = const _LandingStory();
          return SingleChildScrollView(
            padding: EdgeInsets.symmetric(
              horizontal: wide ? 42 : 21,
              vertical: 20,
            ),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 1200),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Align(
                      alignment: Alignment.centerLeft,
                      child: Brand(),
                    ),
                    SizedBox(height: wide ? 72 : 44),
                    if (wide)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Expanded(flex: 5, child: intro),
                          const SizedBox(width: 40),
                          Expanded(flex: 6, child: story),
                        ],
                      )
                    else ...[
                      intro,
                      const SizedBox(height: 26),
                      story,
                    ],
                  ],
                ),
              ),
            ),
          );
        },
      ),
    ),
  );
}

class _LandingStory extends StatefulWidget {
  const _LandingStory();
  @override
  State<_LandingStory> createState() => _LandingStoryState();
}

class _LandingStoryState extends State<_LandingStory>
    with SingleTickerProviderStateMixin {
  late final AnimationController _timeline = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 3490),
  );
  bool _started = false;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _timeline.value = 1;
    } else if (!_started) {
      _timeline.forward();
    }
    _started = true;
  }

  @override
  void dispose() {
    _timeline.dispose();
    super.dispose();
  }

  Widget reveal(double start, double end, Widget child) {
    final value = Curves.easeOutCubic.transform(
      ((_timeline.value - start) / (end - start)).clamp(0, 1),
    );
    return Opacity(
      opacity: value,
      child: Transform.translate(
        offset: Offset(0, (1 - value) * 13),
        child: child,
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Panel(
    child: AnimatedBuilder(
      animation: _timeline,
      builder: (context, _) => Column(
        children: [
          SizedBox(
            height: 210,
            child: _portraitPanel(compact: true, caption: true),
          ),
          const SizedBox(height: 12),
          reveal(
            .03,
            .24,
            const Row(
              children: [
                Expanded(child: _Receipt('Vanessa', '1.800,00 €')),
                SizedBox(width: 10),
                Expanded(child: _Receipt('João', '1.200,00 €')),
              ],
            ),
          ),
          _HouseMotion(progress: _timeline.value),
          reveal(
            .52,
            .69,
            const _Receipt(
              'Conta da casa',
              '1.000,00 €',
              details: 'Vanessa 600 € · João 400 €',
            ),
          ),
          const SizedBox(height: 10),
          reveal(
            .70,
            .90,
            _Receipt(
              'João → Vanessa',
              '200,00 €',
              success: true,
              impact: ((_timeline.value - .71) / .29).clamp(0, 1),
            ),
          ),
        ],
      ),
    ),
  );
}

class _HouseMotion extends StatelessWidget {
  const _HouseMotion({required this.progress});
  final double progress;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 46,
    child: LayoutBuilder(
      builder: (context, size) {
        final arrival = ((progress - .22) / .30).clamp(0.0, 1.0);
        final travel = Curves.easeInCubic.transform(arrival);
        final spark = ((progress - .47) / .13).clamp(0.0, 1.0);
        final glow = sin(spark * pi);
        return Stack(
          alignment: Alignment.center,
          children: [
            if (glow > .01)
              Container(
                width: 34 + glow * 10,
                height: 34 + glow * 10,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: champagne.withValues(alpha: glow * .55),
                  ),
                ),
              ),
            Transform.scale(
              scale: 1 + glow * .18,
              child: const Icon(Icons.home_rounded, color: champagne),
            ),
            if (arrival > 0 && arrival < 1)
              for (final direction in [-1, 1])
                Transform.translate(
                  offset: Offset(
                    direction * (1 - travel) * size.maxWidth * .24,
                    -17 * (1 - travel) + sin(arrival * pi) * 4,
                  ),
                  child: Opacity(
                    opacity: sin(arrival * pi).clamp(0.0, 1.0),
                    child: Icon(
                      Icons.monetization_on_outlined,
                      size: 15,
                      color: direction < 0 ? champagne : mint,
                    ),
                  ),
                ),
          ],
        );
      },
    ),
  );
}

class _Receipt extends StatelessWidget {
  const _Receipt(
    this.title,
    this.amount, {
    this.details,
    this.success = false,
    this.impact = 1,
  });
  final String title, amount;
  final String? details;
  final bool success;
  final double impact;
  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 12),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(11),
      color: success ? const Color(0xff28342a) : raised,
      border: Border.all(
        color: success ? mint.withValues(alpha: .5) : ruleLine,
      ),
    ),
    child: Row(
      children: [
        if (success)
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Stack(
              alignment: Alignment.center,
              clipBehavior: Clip.none,
              children: [
                const Icon(Icons.check_circle_outline, color: mint, size: 20),
                if (impact > 0 && impact < 1)
                  Positioned.fill(
                    child: Transform.scale(
                      scale: 1 + impact,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: mint.withValues(alpha: 1 - impact),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(color: muted, fontSize: 13)),
              if (details != null)
                Text(
                  details!,
                  style: const TextStyle(color: muted, fontSize: 11),
                ),
            ],
          ),
        ),
        Flexible(
          child: Text(
            amount,
            textAlign: TextAlign.end,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              fontFeatures: numeral,
            ),
          ),
        ),
      ],
    ),
  );
}

class AccessScreen extends StatefulWidget {
  const AccessScreen({super.key, required this.store});
  final LedgerStore store;
  @override
  State<AccessScreen> createState() => _AccessScreenState();
}

class _AccessScreenState extends State<AccessScreen> {
  late final Future<bool> _hasHome = widget.store
      .read(widget.store.key(Space.real))
      .then((data) => data != null);
  bool _unlocked = false;
  bool _restoring = false;

  Future<void> _restore() async {
    if (_restoring) return;
    setState(() => _restoring = true);
    try {
      final snapshot = await widget.store.read(widget.store.key(Space.real));
      final backup = await pickBackup();
      if (backup == null || !mounted) return;
      if (snapshot != null) {
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('Restaurar esta cópia?'),
            content: Text(
              'A casa «${backup.name}» vai substituir os dados locais.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context, false),
                child: const Text('Cancelar'),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(context, true),
                child: const Text('Substituir e restaurar'),
              ),
            ],
          ),
        );
        if (confirmed != true || !mounted) return;
      }
      await widget.store.restore(
        Space.real,
        backup,
        expectedSnapshot: snapshot,
      );
      if (mounted) Navigator.pushReplacementNamed(context, '/app');
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorMessage(error))));
      }
    } finally {
      if (mounted) setState(() => _restoring = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final reduced = MediaQuery.disableAnimationsOf(context);
    return Theme(
      data: appTheme(light: true),
      child: Scaffold(
        backgroundColor: ivory,
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final wide = constraints.maxWidth >= 790;
              final form = Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: wide ? 56 : 22,
                  vertical: 24,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        onPressed: () => Navigator.canPop(context)
                            ? Navigator.pop(context)
                            : Navigator.pushReplacementNamed(context, '/'),
                        icon: const Icon(Icons.arrow_back),
                        label: const Text('Voltar'),
                      ),
                    ),
                    const SizedBox(height: 18),
                    const Align(
                      alignment: Alignment.centerLeft,
                      child: Brand(light: true),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      'A vossa casa.',
                      style: Theme.of(context).textTheme.headlineLarge
                          ?.copyWith(color: ink),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Abram a casa que guardaram neste dispositivo ou configurem uma nova.',
                      style: TextStyle(color: ink),
                    ),
                    const SizedBox(height: 24),
                    if (!reduced)
                      TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0, end: _unlocked ? 1 : 0),
                        duration: const Duration(milliseconds: 565),
                        curve: Curves.easeInOutCubic,
                        builder: (context, progress, _) => _Capsule(
                          progress: progress,
                          onEnter: _unlocked
                              ? null
                              : () => setState(() => _unlocked = true),
                        ),
                      ),
                    AnimatedSize(
                      duration: reduced
                          ? Duration.zero
                          : const Duration(milliseconds: 250),
                      child: _unlocked || reduced
                          ? FutureBuilder<bool>(
                              future: _hasHome,
                              builder: (context, snapshot) {
                                if (snapshot.hasError) {
                                  return Text(errorMessage(snapshot.error!));
                                }
                                if (!snapshot.hasData) {
                                  return const Center(
                                    child: CircularProgressIndicator(),
                                  );
                                }
                                return FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    backgroundColor: champagne,
                                    foregroundColor: ink,
                                  ),
                                  onPressed: () =>
                                      Navigator.pushNamed(context, '/app'),
                                  label: Text(
                                    snapshot.data!
                                        ? 'Abrir a nossa casa'
                                        : 'Criar a nossa casa',
                                  ),
                                  icon: const Icon(Icons.arrow_forward_rounded),
                                );
                              },
                            )
                          : const SizedBox.shrink(),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      alignment: WrapAlignment.center,
                      children: [
                        TextButton(
                          onPressed: _restoring ? null : _restore,
                          child: const Text('Restaurar backup'),
                        ),
                        TextButton(
                          onPressed: () =>
                              Navigator.pushNamed(context, '/app/demo'),
                          child: const Text('Abrir demonstração'),
                        ),
                      ],
                    ),
                  ],
                ),
              );
              final portrait = _portraitPanel(compact: !wide);
              return Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1200),
                  child: wide
                      ? Row(
                          children: [
                            Expanded(
                              child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: portrait,
                              ),
                            ),
                            Expanded(child: SingleChildScrollView(child: form)),
                          ],
                        )
                      : SingleChildScrollView(
                          child: Column(
                            children: [
                              Padding(
                                padding: const EdgeInsets.fromLTRB(
                                  16,
                                  12,
                                  16,
                                  0,
                                ),
                                child: SizedBox(
                                  height: 178,
                                  width: double.infinity,
                                  child: portrait,
                                ),
                              ),
                              form,
                            ],
                          ),
                        ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

class _Capsule extends StatelessWidget {
  const _Capsule({required this.progress, this.onEnter});
  final double progress;
  final VoidCallback? onEnter;
  @override
  Widget build(BuildContext context) {
    final height = 56 * (1 - progress);
    return SizedBox(
      height: height,
      child: ClipRect(
        child: OverflowBox(
          alignment: Alignment.topCenter,
          minHeight: 54,
          maxHeight: 54,
          child: Stack(
            fit: StackFit.expand,
            children: [
              for (final direction in [-1, 1])
                FractionallySizedBox(
                  widthFactor: .5,
                  alignment: direction < 0
                      ? Alignment.centerLeft
                      : Alignment.centerRight,
                  child: Transform.translate(
                    offset: Offset(direction * progress * 36, 0),
                    child: Opacity(
                      opacity: 1 - progress,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Color(0xfff5ddae),
                              Color(0xffd0a667),
                              Color(0xfffae5bb),
                              Color(0xffb48144),
                            ],
                          ),
                          borderRadius: BorderRadius.horizontal(
                            left: Radius.circular(
                              direction < 0 ? 46 : progress * 40,
                            ),
                            right: Radius.circular(
                              direction > 0 ? 46 : progress * 40,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              if (onEnter != null)
                TextButton.icon(
                  onPressed: onEnter,
                  icon: const Icon(Icons.lock_open_rounded),
                  label: const Text('Entrar'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
