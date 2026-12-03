import 'dart:js_interop';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

class ApprovedApp extends StatelessWidget {
  const ApprovedApp({super.key});

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: HtmlElementView.fromTagName(
      tagName: 'iframe',
      onElementCreated: (element) {
        final frame = element as web.HTMLIFrameElement;
        final hash = web.window.location.hash.replaceFirst('#/', '#');
        frame
          ..title = 'Conta a Dois'
          ..src = 'assets/assets/approved/index.html$hash'
          ..style.border = '0';
        frame.addEventListener(
          'load',
          ((web.Event _) {
            final content = frame.contentWindow;
            if (content == null) return;
            content.addEventListener(
              'hashchange',
              ((web.Event _) {
                final route = content.location.hash;
                web.window.history.replaceState(
                  null,
                  '',
                  route.isEmpty ? './' : route,
                );
              }).toJS,
            );
          }).toJS,
        );
      },
    ),
  );
}
