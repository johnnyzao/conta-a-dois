import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';

import 'design.dart';
import 'entry.dart';
import 'store.dart';
import 'workspace.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('pt_PT');
  runApp(ContaADois(store: openLedgerStore()));
}

class ContaADois extends StatelessWidget {
  const ContaADois({super.key, required this.store});
  final LedgerStore store;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Conta a Dois',
    debugShowCheckedModeBanner: false,
    theme: appTheme(),
    locale: const Locale('pt', 'PT'),
    supportedLocales: const [Locale('pt', 'PT')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    onGenerateInitialRoutes: (initial) {
      final path = initial == '/' && Uri.base.fragment.isNotEmpty
          ? Uri.base.fragment
          : initial;
      return [
        _route(
          context,
          RouteSettings(name: path.startsWith('/') ? path : '/$path'),
        ),
      ];
    },
    onGenerateRoute: (settings) => _route(context, settings),
  );

  Route<void> _route(BuildContext context, RouteSettings settings) {
    final screen = switch (settings.name) {
      '/login' => AccessScreen(store: store),
      '/app/demo' => Workspace(store: store, space: Space.demo),
      '/app' || '/app/real' => Workspace(store: store, space: Space.real),
      _ => const LandingScreen(),
    };
    return PageRouteBuilder<void>(
      settings: settings,
      pageBuilder: (_, _, _) => screen,
      transitionDuration: const Duration(milliseconds: 430),
      reverseTransitionDuration: const Duration(milliseconds: 260),
      transitionsBuilder: (context, animation, secondary, child) {
        if (MediaQuery.disableAnimationsOf(context)) return child;
        final eased = animation.drive(CurveTween(curve: Curves.easeOutCubic));
        return FadeTransition(
          opacity: eased,
          child: SlideTransition(
            position: eased.drive(
              Tween(begin: const Offset(0, .014), end: Offset.zero),
            ),
            child: child,
          ),
        );
      },
    );
  }
}
