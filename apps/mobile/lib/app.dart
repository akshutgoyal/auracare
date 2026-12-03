import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/providers.dart';
import 'core/theme.dart';
import 'features/auth/auth_screens.dart';
import 'features/shell/home_shell.dart';

class AuraCareApp extends ConsumerWidget {
  const AuraCareApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);

    return MaterialApp(
      title: 'AuraCare',
      debugShowCheckedModeBanner: false,
      theme: buildAuraTheme(),
      home: auth.isLoading
          ? const _BootSplash()
          : auth.isSignedIn
              ? const HomeShell()
              : const WelcomeScreen(),
    );
  }
}

/// Shown only while secure storage is read and the session validated.
class _BootSplash extends StatelessWidget {
  const _BootSplash();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.lavenderFaint,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                gradient: AuraColors.heroGradient,
                borderRadius: BorderRadius.circular(AuraRadius.md),
              ),
              alignment: Alignment.center,
              child: const Text(
                'A',
                style: TextStyle(
                  fontFamily: 'Fraunces',
                  fontSize: 26,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                ),
              ),
            ),
            const SizedBox(height: AuraSpace.lg),
            Text('AuraCare', style: AuraText.h2),
            const SizedBox(height: 4),
            Text('You deserve to be heard.', style: AuraText.tiny),
          ],
        ),
      ),
    );
  }
}
