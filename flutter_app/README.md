# Conta a Dois para Android e iOS

A aplicação Flutter inclui a interface numa WebView do sistema. Os recursos visuais viajam no pacote da app e a instalação funciona offline.

## Compilar

Na raiz de `conta-a-dois`, corre `npm ci` na primeira utilização e depois `npm run build:app`. O build prepara a interface em `flutter_app/assets/approved`.

Em `flutter_app`, com Flutter 3.50 e Dart 3.14:

| Destino | Comando |
| --- | --- |
| Android ou iPhone ligado | `flutter run -d <id do dispositivo>` |
| APK Android | `flutter build apk --release --target-platform android-arm64,android-x64` |

Usa `flutter devices` para obter o ID. O APK fica em `build/app/outputs/flutter-apk/app-release.apk` e usa a assinatura de desenvolvimento. Para compilar iOS é necessário macOS com Xcode.

## Dados

O Flutter guarda a casa e todo o histórico financeiro em `conta-a-dois.db` na pasta privada da instalação, com gravações transacionais. Se a casa estava guardada na WebView da versão anterior, é importada na primeira abertura. Em **Definições** podes exportar ou restaurar um backup JSON v1. Em **Fluxo de caixa**, podes exportar CSV.

As animações estão ativas por defeito. Podes ajustar a preferência em **Definições → Animações da interface**.

## Verificações locais

Na raiz, `npm run build:app` verifica TypeScript e prepara os recursos. Em `flutter_app`, usa `flutter analyze` e `flutter test test/approved_assets_test.dart` para verificar o código Flutter e os recursos embutidos.
