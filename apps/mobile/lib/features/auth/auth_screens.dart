import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  static const _points = [
    (
      'Communities that fit',
      'Topic-based peer support, moderated, and separated by age so you are never in the wrong room.',
    ),
    (
      'Say how you want to be supported',
      'Before you post, choose whether you want someone to listen, practical suggestions, or resources.',
    ),
    (
      'A journal only you can read',
      'Encrypted at rest. Not visible to moderators, administrators or anyone else.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.background,
      body: Stack(
        children: [
          const Positioned(
            top: -160,
            left: -140,
            child: _AuthBlob(AuraColors.lavender),
          ),
          const Positioned(
            top: 60,
            right: -150,
            child: _AuthBlob(AuraColors.sky),
          ),
          SafeArea(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AuraSpace.xl,
                AuraSpace.xl,
                AuraSpace.xl,
                AuraSpace.xxxl,
              ),
              children: [
                Row(
                  children: [
                    const AuraMark(size: 46),
                    const SizedBox(width: AuraSpace.md),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('AuraCare', style: AuraText.h2),
                        Text('You deserve to be heard.', style: AuraText.tiny),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: AuraSpace.xxl),
                AuraGradientHeading(
                  solid: 'Somewhere quiet,\nwhere someone',
                  emphasis: 'listens.',
                  style: AuraText.display,
                ),
                const SizedBox(height: AuraSpace.md),
                Text(
                  'Peer support, private reflection and thoughtful professional care — '
                  'at whatever pace you arrive with.',
                  style: AuraText.bodyMuted.copyWith(height: 1.6),
                ),
                const SizedBox(height: AuraSpace.xl),
                for (final (title, body) in _points) ...[
                  AuraCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: AuraText.h3),
                        const SizedBox(height: AuraSpace.xs),
                        Text(body, style: AuraText.small.copyWith(height: 1.5)),
                      ],
                    ),
                  ),
                  const SizedBox(height: AuraSpace.md),
                ],
                const SizedBox(height: AuraSpace.sm),
                AuraButton(
                  label: 'Create an account',
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const RegisterScreen(),
                    ),
                  ),
                ),
                const SizedBox(height: AuraSpace.md),
                AuraButton(
                  label: 'I already have an account',
                  variant: AuraButtonVariant.secondary,
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const LoginScreen(),
                    ),
                  ),
                ),
                const SizedBox(height: AuraSpace.xl),
                Text(
                  'AuraCare is not an emergency service and does not provide medical '
                  'diagnosis. If you are in immediate danger, contact local emergency services.',
                  style: AuraText.tiny,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AuraSpace.sm),
                Text(
                  'AuraCare is for people aged 13 and over.',
                  style: AuraText.tiny,
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Soft ambient blob used behind the auth screens.
///
/// Painted with a radial gradient rather than a blur filter: it produces the
/// same soft falloff with far less GPU work on lower-end Android devices.
class _AuthBlob extends StatelessWidget {
  const _AuthBlob(this.color);

  final Color color;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        width: 340,
        height: 340,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(
            colors: [color.withValues(alpha: 0.55), color.withValues(alpha: 0)],
            stops: const [0.0, 1.0],
          ),
        ),
      ),
    );
  }
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    /*
     * The submit button is disabled while either field is empty, but that
     * condition is read during build. Without a listener nothing rebuilds as
     * the member types, so the button stayed at its first-render state —
     * disabled — and the form could never be submitted.
     */
    for (final controller in [_email, _password]) {
      controller.addListener(_refresh);
    }
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    _email.removeListener(_refresh);
    _password.removeListener(_refresh);
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });

    final controller = ref.read(authProvider.notifier);
    try {
      final success = await controller.signIn(_email.text, _password.text);
      if (!mounted) return;
      if (success) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      } else {
        setState(() => _error = ref.read(authProvider).error);
      }
    } catch (_) {
      // Never strand the button in its loading state.
      if (mounted) {
        setState(() => _error = 'Sign-in failed. Please try again.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(backgroundColor: AuraColors.background),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AuraSpace.xl),
          children: [
            Text('Welcome back', style: AuraText.h1),
            const SizedBox(height: AuraSpace.xs),
            Text(
              'Your AuraCare account works here and on the website.',
              style: AuraText.small,
            ),
            const SizedBox(height: AuraSpace.xl),
            if (_error != null) ...[
              AuraErrorBanner(_error!),
              const SizedBox(height: AuraSpace.lg),
            ],
            AuraField(
              label: 'Email',
              required: true,
              child: AuraInput(
                controller: _email,
                placeholder: 'you@example.com',
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
              ),
            ),
            const SizedBox(height: AuraSpace.lg),
            AuraField(
              label: 'Password',
              required: true,
              child: AuraInput(
                controller: _password,
                placeholder: '••••••••',
                obscureText: true,
                autofillHints: const [AutofillHints.password],
              ),
            ),
            const SizedBox(height: AuraSpace.sm),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => const ForgotPasswordScreen(),
                  ),
                ),
                child: const Text(
                  'Forgot your password?',
                  style: TextStyle(
                    fontFamily: 'Manrope',
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: AuraColors.accentForeground,
                  ),
                ),
              ),
            ),
            const SizedBox(height: AuraSpace.md),
            AuraButton(
              label: 'Sign in',
              isLoading: _busy,
              onPressed: _email.text.isEmpty || _password.text.isEmpty
                  ? null
                  : _submit,
            ),
          ],
        ),
      ),
    );
  }
}

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _email = TextEditingController();
  String? _error;
  bool _busy = false;
  bool _sent = false;

  @override
  void initState() {
    super.initState();
    // "Send reset link" is enabled from `_email.text`, read during build;
    // without a listener the button never leaves its initial disabled state.
    _email.addListener(_refresh);
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _email.removeListener(_refresh);
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(apiClientProvider).forgotPassword(_email.text);
      if (!mounted) return;
      setState(() => _sent = true);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(backgroundColor: AuraColors.background),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AuraSpace.xl),
          children: [
            Text('Reset your password', style: AuraText.h1),
            const SizedBox(height: AuraSpace.xs),
            Text(
              'Enter the email on your account. We will send a reset link that expires in 60 minutes.',
              style: AuraText.small,
            ),
            const SizedBox(height: AuraSpace.xl),
            if (_sent)
              const AuraNotice(
                tone: AuraNoticeTone.success,
                icon: Icons.mark_email_read_outlined,
                message: 'If that email is registered, a reset link is on its way. You can complete the reset on the AuraCare website.',
              )
            else ...[
              if (_error != null) ...[
                AuraErrorBanner(_error!),
                const SizedBox(height: AuraSpace.lg),
              ],
              AuraField(
                label: 'Email',
                required: true,
                child: AuraInput(
                  controller: _email,
                  placeholder: 'you@example.com',
                  keyboardType: TextInputType.emailAddress,
                ),
              ),
              const SizedBox(height: AuraSpace.lg),
              AuraButton(
                label: 'Send reset link',
                isLoading: _busy,
                onPressed: _email.text.isEmpty ? null : _submit,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _displayName = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _dob = TextEditingController();
  final _guardian = TextEditingController();

  bool _acceptedTerms = false;
  bool _acceptedPrivacy = false;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    /*
     * Rebuild as the member types: the submit button's enabled state and the
     * guardian field both depend on current input.
     *
     * `_guardian` is included because `_canSubmit` reads it for under-18s.
     * Omitting it left the button disabled for a minor who filled the guardian
     * email last, with no visible reason why.
     */
    for (final controller in [
      _displayName,
      _email,
      _password,
      _dob,
      _guardian,
    ]) {
      controller.addListener(_refresh);
    }
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    for (final controller in [
      _displayName,
      _email,
      _password,
      _dob,
      _guardian,
    ]) {
      controller.removeListener(_refresh);
      controller.dispose();
    }
    super.dispose();
  }

  /// Age in whole years from the entered date of birth, or null if that cannot
  /// be parsed.
  int? get _age {
    final parsed = DateTime.tryParse(_dob.text.trim());
    if (parsed == null) return null;
    final now = DateTime.now();
    var age = now.year - parsed.year;
    if (now.month < parsed.month ||
        (now.month == parsed.month && now.day < parsed.day)) {
      age--;
    }
    return age;
  }

  /// Guardian consent is required under 18; the server enforces the same rule.
  bool get _isMinor {
    final age = _age;
    return age != null && age >= 13 && age < 18;
  }

  /// Whether the entered date of birth is usable.
  ///
  /// A date in the future or an age under 13 must block submission. Previously
  /// `_isMinor` returned false for under-13s, so they fell through as adults:
  /// the guardian field never appeared and submission was enabled, silently
  /// skipping the consent step the screen itself says is mandatory.
  bool get _dobAcceptable {
    final age = _age;
    return age != null && age >= 13 && age < 120;
  }

  /// Message explaining why the date of birth blocks submission, if it does.
  String? get _dobError {
    final age = _age;
    if (_dob.text.trim().isEmpty) return null;
    if (age == null) return 'Enter your date of birth as YYYY-MM-DD.';
    if (age < 13) return 'AuraCare is for people aged 13 and over.';
    if (age >= 120) return 'Please check that date of birth.';
    return null;
  }

  bool get _canSubmit =>
      _displayName.text.trim().length >= 2 &&
      _email.text.contains('@') &&
      _password.text.length >= 10 &&
      _dobAcceptable &&
      _acceptedTerms &&
      _acceptedPrivacy &&
      (!_isMinor || _guardian.text.contains('@'));

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final success = await ref
          .read(authProvider.notifier)
          .register(
            email: _email.text,
            password: _password.text,
            displayName: _displayName.text,
            dateOfBirth: _dob.text.trim(),
            acceptedTerms: _acceptedTerms,
            acceptedPrivacy: _acceptedPrivacy,
            guardianEmail: _isMinor ? _guardian.text : null,
          );
      if (!mounted) return;
      if (success) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      } else {
        setState(() => _error = ref.read(authProvider).error);
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Could not create the account. Please try again.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(backgroundColor: AuraColors.background),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AuraSpace.xl),
          children: [
            Text('Create your account', style: AuraText.h1),
            const SizedBox(height: AuraSpace.xs),
            Text(
              'Take your time — nothing is public by default.',
              style: AuraText.small,
            ),
            const SizedBox(height: AuraSpace.xl),
            if (_error != null) ...[
              AuraErrorBanner(_error!),
              const SizedBox(height: AuraSpace.lg),
            ],
            AuraField(
              label: 'Display name',
              hint: 'What other members see. A first name is fine.',
              required: true,
              child: AuraInput(
                controller: _displayName,
                placeholder: 'Aria',
                maxLength: 40,
                textCapitalization: TextCapitalization.words,
              ),
            ),
            const SizedBox(height: AuraSpace.lg),
            AuraField(
              label: 'Email',
              required: true,
              child: AuraInput(
                controller: _email,
                placeholder: 'you@example.com',
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
              ),
            ),
            const SizedBox(height: AuraSpace.lg),
            AuraField(
              label: 'Password',
              hint: 'At least 10 characters, with upper and lowercase letters and a number.',
              required: true,
              child: AuraInput(
                controller: _password,
                placeholder: '••••••••••',
                obscureText: true,
                autofillHints: const [AutofillHints.newPassword],
              ),
            ),
            const SizedBox(height: AuraSpace.lg),
            AuraField(
              label: 'Date of birth',
              hint: 'Format: YYYY-MM-DD. Used only to place you in an age-appropriate community.',
              required: true,
              // Inline error so a disabled submit button always has a visible
              // reason instead of looking unresponsive.
              error: _dobError,
              child: AuraInput(
                controller: _dob,
                placeholder: '2004-06-15',
                keyboardType: TextInputType.datetime,
              ),
            ),
            if (_isMinor) ...[
              const SizedBox(height: AuraSpace.lg),
              AuraCard(
                color: AuraColors.background,
                child: AuraField(
                  label: 'Guardian email',
                  hint: 'Required under 18. We will email them to confirm consent. There is no direct messaging between members.',
                  required: true,
                  child: AuraInput(
                    controller: _guardian,
                    placeholder: 'guardian@example.com',
                    keyboardType: TextInputType.emailAddress,
                  ),
                ),
              ),
            ],
            const SizedBox(height: AuraSpace.lg),
            _ConsentRow(
              value: _acceptedTerms,
              label: 'I agree to the terms of use.',
              onChanged: (v) => setState(() => _acceptedTerms = v),
            ),
            const SizedBox(height: AuraSpace.md),
            _ConsentRow(
              value: _acceptedPrivacy,
              label: 'I have read the privacy notice.',
              onChanged: (v) => setState(() => _acceptedPrivacy = v),
            ),
            const SizedBox(height: AuraSpace.xl),
            AuraButton(
              label: 'Create account',
              isLoading: _busy,
              onPressed: _canSubmit ? _submit : null,
            ),
            const SizedBox(height: AuraSpace.lg),
            Text(
              'AuraCare is for people aged 13 and over and is not an emergency service.',
              style: AuraText.tiny,
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class _ConsentRow extends StatelessWidget {
  const _ConsentRow({
    required this.value,
    required this.label,
    required this.onChanged,
  });

  final bool value;
  final String label;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => onChanged(!value),
      borderRadius: BorderRadius.circular(AuraRadius.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: AuraSpace.xs),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 24,
              height: 24,
              child: Checkbox(
                value: value,
                onChanged: (v) => onChanged(v ?? false),
                activeColor: AuraColors.accentForeground,
                side: const BorderSide(color: AuraColors.border, width: 1.5),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(6),
                ),
              ),
            ),
            const SizedBox(width: AuraSpace.md),
            Expanded(
              child: Text(
                label,
                style: AuraText.small.copyWith(
                  color: AuraColors.mutedForeground,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
