import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import '../auth/auth_screens.dart';

/// Account deletion.
///
/// Two gates, both deliberate: typing DELETE and re-entering the password. On a
/// phone the realistic failure is a mistaken tap, and this action cannot be undone
/// from the member's side — the server soft-deletes immediately, revokes every
/// refresh token and schedules the journal for purging.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key});

  @override
  ConsumerState<DeleteAccountScreen> createState() =>
      _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _reason = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    // Without listeners the submit button never re-enables after the first edit,
    // the same bug that previously left the login and register buttons dead.
    _password.addListener(_onChanged);
    _confirm.addListener(_onChanged);
  }

  @override
  void dispose() {
    _password.removeListener(_onChanged);
    _confirm.removeListener(_onChanged);
    _password.dispose();
    _confirm.dispose();
    _reason.dispose();
    super.dispose();
  }

  void _onChanged() => setState(() {});

  bool get _canDelete =>
      !_busy && _confirm.text.trim() == 'DELETE' && _password.text.isNotEmpty;

  Future<void> _delete() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final message = await ref
          .read(apiClientProvider)
          .deleteAccount(password: _password.text, reason: _reason.text);

      // The server has already revoked the session, so the local one is dead.
      await ref.read(authProvider.notifier).signOut();
      if (!mounted) return;
      await Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute<void>(
          builder: (_) => _DeletionCompleteScreen(message: message),
        ),
        (route) => false,
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Delete account')),
      body: ListView(
        padding: const EdgeInsets.all(AuraSpace.lg),
        children: [
          Text('What happens if you delete', style: AuraText.h3),
          const SizedBox(height: AuraSpace.sm),
          Text(
            'You are signed out on every device immediately. Your journal entries '
            'are permanently erased within 30 days. Your profile photo is destroyed '
            'straight away. Your posts and comments are hidden from other members. '
            'We keep a minimal record of moderation decisions and safety reports, '
            'because we are responsible for how those were handled. You will not be '
            'able to sign in with this email again.',
            style: AuraText.small,
          ),
          const SizedBox(height: AuraSpace.lg),

          if (_error != null) ...[
            AuraErrorBanner(_error!),
            const SizedBox(height: AuraSpace.md),
          ],

          AuraField(
            label: 'Your password',
            required: true,
            hint: 'We ask for this so nobody else can do it for you',
            child: AuraInput(
              controller: _password,
              obscureText: true,
              placeholder: 'Your password',
            ),
          ),
          const SizedBox(height: AuraSpace.md),
          AuraField(
            label: 'Reason (optional)',
            child: AuraInput(
              controller: _reason,
              placeholder: 'Anything you want to tell us',
            ),
          ),
          const SizedBox(height: AuraSpace.md),
          AuraField(
            label: 'Type DELETE to confirm',
            required: true,
            child: AuraInput(controller: _confirm),
          ),
          const SizedBox(height: AuraSpace.lg),

          AuraButton(
            label: 'Permanently delete my account',
            variant: AuraButtonVariant.danger,
            isLoading: _busy,
            onPressed: _canDelete ? _delete : null,
          ),
          const SizedBox(height: AuraSpace.xs),
          Text(
            'This cannot be undone once the retention job has run.',
            style: AuraText.tiny,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _DeletionCompleteScreen extends StatelessWidget {
  const _DeletionCompleteScreen({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(AuraSpace.lg),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Your account is scheduled for deletion',
                style: AuraText.h2,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AuraSpace.md),
              Text(message, style: AuraText.small, textAlign: TextAlign.center),
              const SizedBox(height: AuraSpace.sm),
              Text(
                'If you did not mean to do this, contact us straight away — '
                'deletion can be reversed until the retention job runs.',
                style: AuraText.tiny,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AuraSpace.xl),
              AuraButton(
                label: 'Back to AuraCare',
                onPressed: () => Navigator.of(context).pushAndRemoveUntil(
                  MaterialPageRoute<void>(
                    builder: (_) => const WelcomeScreen(),
                  ),
                  (route) => false,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
