import 'package:material_ui/material_ui.dart';

import 'ledger.dart';

const espresso = Color(0xff191613);
const panelColor = Color(0xff27201b);
const raised = Color(0xff342923);
const ivory = Color(0xfff7f2e9);
const champagne = Color(0xffe5bb7d);
const muted = Color(0xffc5b6a5);
const ruleLine = Color(0xff504136);
const mint = Color(0xffa6d3ab);
const rose = Color(0xffffb0a0);
const ink = Color(0xff2d2119);
const numeral = [FontFeature.tabularFigures()];
const appFont = 'Rethink Sans';

ThemeData appTheme({bool light = false}) {
  final scheme = light
      ? const ColorScheme.light(
          primary: ink,
          onPrimary: ivory,
          surface: ivory,
          onSurface: ink,
          surfaceContainerHighest: Color(0xffe9dfd1),
          outline: Color(0xffa28b78),
        )
      : const ColorScheme.dark(
          primary: champagne,
          secondary: champagne,
          secondaryContainer: raised,
          onSecondaryContainer: champagne,
          onPrimary: espresso,
          surface: espresso,
          onSurface: ivory,
          surfaceContainerHighest: raised,
          outline: ruleLine,
          error: rose,
          onError: espresso,
        );
  final base = ThemeData.from(colorScheme: scheme)
      .copyWith(scaffoldBackgroundColor: scheme.surface);
  final text = base.textTheme.apply(fontFamily: appFont);
  return base.copyWith(
    textTheme: text.copyWith(
      displayLarge: text.displayLarge?.copyWith(fontWeight: FontWeight.w700),
      headlineLarge: text.headlineLarge?.copyWith(fontWeight: FontWeight.w700),
      headlineSmall: text.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
      titleLarge: text.titleLarge?.copyWith(fontWeight: FontWeight.w700),
      titleMedium: text.titleMedium?.copyWith(fontWeight: FontWeight.w700),
    ),
    inputDecorationTheme: InputDecorationThemeData(
      filled: true,
      fillColor: light ? const Color(0xfffdf9f2) : espresso,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: scheme.outline),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 16),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        textStyle: const TextStyle(
          fontFamily: appFont,
          fontWeight: FontWeight.w700,
        ),
      ),
    ),
    appBarTheme: AppBarThemeData(
      backgroundColor: scheme.surface,
      foregroundColor: scheme.onSurface,
    ),
    chipTheme: ChipThemeData(
      backgroundColor: light ? const Color(0xffefe6db) : panelColor,
      selectedColor: light ? const Color(0xffe7cfab) : const Color(0xff513b29),
      checkmarkColor: light ? ink : champagne,
      labelStyle: TextStyle(
        color: light ? ink : ivory,
        fontFamily: appFont,
        fontWeight: FontWeight.w600,
      ),
      side: BorderSide(color: scheme.outline),
      padding: const EdgeInsets.symmetric(horizontal: 6),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      iconTheme: WidgetStateProperty.resolveWith(
        (states) => IconThemeData(
          color: states.contains(WidgetState.selected) ? champagne : ivory,
          size: 21,
        ),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (states) => TextStyle(
          color: states.contains(WidgetState.selected) ? champagne : ivory,
          fontFamily: appFont,
          fontWeight: FontWeight.w600,
          fontSize: 11,
        ),
      ),
    ),
    dividerTheme: DividerThemeData(color: scheme.outline),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: light ? ink : ivory,
      contentTextStyle: TextStyle(
        color: light ? ivory : ink,
        fontFamily: appFont,
      ),
    ),
  );
}

class Brand extends StatelessWidget {
  const Brand({super.key, this.light = false});
  final bool light;
  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Conta a Dois',
    excludeSemantics: true,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          width: 34,
          height: 34,
          child: CustomPaint(painter: _Mark(light)),
        ),
        const SizedBox(width: 7),
        Flexible(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              'Em comum',
              style: TextStyle(
                fontFamily: appFont,
                fontWeight: FontWeight.w700,
                fontSize: 22,
                color: light ? ink : ivory,
                letterSpacing: -.7,
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

class _Mark extends CustomPainter {
  const _Mark(this.light);
  final bool light;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 64, size.height / 64);
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4.8
      ..strokeCap = StrokeCap.round;
    Path link() => Path()
      ..moveTo(32, 18)
      ..lineTo(26, 18)
      ..arcToPoint(
        const Offset(26, 46),
        radius: const Radius.circular(14),
        clockwise: false,
      )
      ..lineTo(31, 46)
      ..arcToPoint(
        const Offset(40, 37),
        radius: const Radius.circular(9),
        clockwise: false,
      )
      ..lineTo(40, 34);
    canvas.drawPath(link(), line..color = light ? ink : ivory);
    canvas.translate(64, 64);
    canvas.rotate(3.141592653589793);
    canvas.drawPath(
      link(),
      line..color = light ? const Color(0xff9c672c) : champagne,
    );
  }

  @override
  bool shouldRepaint(_Mark oldDelegate) => oldDelegate.light != light;
}

class Panel extends StatelessWidget {
  const Panel({
    super.key,
    this.title,
    this.subtitle,
    this.action,
    required this.child,
    this.color = panelColor,
  });
  final String? title, subtitle;
  final Widget? action;
  final Widget child;
  final Color color;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: color,
      border: Border.all(color: ruleLine),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Padding(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null || action != null)
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (title != null)
                        Text(
                          title!,
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                      if (subtitle != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Text(
                            subtitle!,
                            style: const TextStyle(color: muted),
                          ),
                        ),
                    ],
                  ),
                ),
                if (action != null) ...[const SizedBox(width: 8), action!],
              ],
            ),
          if (title != null || action != null) const SizedBox(height: 14),
          child,
        ],
      ),
    ),
  );
}

class Amount extends StatelessWidget {
  const Amount(
    this.cents, {
    super.key,
    this.style,
    this.fullMotion = true,
    this.duration = const Duration(milliseconds: 550),
  });
  final int cents;
  final TextStyle? style;
  final bool fullMotion;
  final Duration duration;
  @override
  Widget build(BuildContext context) {
    final amountStyle = (style ?? const TextStyle(fontWeight: FontWeight.w700))
        .copyWith(fontFeatures: numeral);
    Widget value(int amount) =>
        Text(money(amount), style: amountStyle, textAlign: TextAlign.end);
    if (!fullMotion || MediaQuery.disableAnimationsOf(context)) {
      return value(cents);
    }
    return Semantics(
      label: money(cents),
      excludeSemantics: true,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: cents.toDouble()),
        duration: duration,
        curve: Curves.easeOutCubic,
        builder: (context, amount, _) => value(amount.round()),
      ),
    );
  }
}

class LabelPill extends StatelessWidget {
  const LabelPill(this.label, {super.key, this.color = champagne});
  final String label;
  final Color color;
  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(100),
      color: color.withValues(alpha: .1),
      border: Border.all(color: color.withValues(alpha: .35)),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 9),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 12,
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
  );
}

class LedgerLine extends StatelessWidget {
  const LedgerLine({
    super.key,
    required this.title,
    this.subtitle,
    this.amount,
    this.onTap,
    this.leading,
    this.trailing,
    this.motion = true,
  });
  final String title;
  final String? subtitle;
  final int? amount;
  final IconData? leading;
  final Widget? trailing;
  final VoidCallback? onTap;
  final bool motion;
  @override
  Widget build(BuildContext context) => Material(
    color: Colors.transparent,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      hoverColor: raised,
      focusColor: raised,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
        child: Row(
          children: [
            if (leading != null) ...[
              Icon(leading, color: champagne, size: 20),
              const SizedBox(width: 10),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  if (subtitle != null)
                    Text(
                      subtitle!,
                      style: const TextStyle(color: muted, fontSize: 12),
                    ),
                ],
              ),
            ),
            if (amount != null) ...[
              const SizedBox(width: 8),
              Amount(amount!, fullMotion: motion),
            ],
            if (trailing != null) ...[const SizedBox(width: 6), trailing!],
            if (onTap != null)
              const Padding(
                padding: EdgeInsetsDirectional.only(start: 6),
                child: Icon(
                  Icons.chevron_right_rounded,
                  color: muted,
                  size: 20,
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

class Empty extends StatelessWidget {
  const Empty(this.message, {super.key});
  final String message;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 12),
    child: Text(message, style: const TextStyle(color: muted)),
  );
}

class Meter extends StatelessWidget {
  const Meter(
    this.progress, {
    super.key,
    this.color = champagne,
    this.motion = true,
  });
  final double progress;
  final Color color;
  final bool motion;
  @override
  Widget build(BuildContext context) => Semantics(
    value: '${(progress.clamp(0, 1) * 100).round()}%',
    child: ExcludeSemantics(
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: progress.clamp(0, 1)),
        duration: !motion || MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 610),
        curve: Curves.easeOutCubic,
        builder: (_, value, _) => ClipRRect(
          borderRadius: BorderRadius.circular(10),
          child: LinearProgressIndicator(
            value: value,
            minHeight: 6,
            color: color,
            backgroundColor: ruleLine,
          ),
        ),
      ),
    ),
  );
}
