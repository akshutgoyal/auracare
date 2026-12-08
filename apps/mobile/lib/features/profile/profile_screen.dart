import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/auth_constants.dart';
import '../../core/providers.dart';
import '../../core/support_mode.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import '../appointments/appointments_screen.dart';
import '../membership/membership_screen.dart';
import 'delete_account_screen.dart';
import '../notifications/notifications_screen.dart';
import '../workshops/workshops_screen.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  /// Pick an image and upload it.
  ///
  /// The server re-validates size and format, so this only catches the common
  /// mistakes early to save a round trip.
  Future<void> _changeAvatar(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 90,
      );
      if (picked == null) return;

      final bytes = await picked.readAsBytes();
      if (bytes.length > 5 * 1024 * 1024) {
        messenger.showSnackBar(
          const SnackBar(
            content: Text(
              'That image is larger than 5 MB. Pick a smaller one.',
            ),
          ),
        );
        return;
      }

      await ref
          .read(apiClientProvider)
          .uploadAvatar(
            bytes: bytes,
            filename: picked.name,
            contentType: picked.mimeType ?? 'image/jpeg',
          );

      ref.invalidate(profileProvider);
      // AuthState also caches avatarUrl and is used as a fallback below, so it
      // must be refreshed too or the two views disagree.
      await ref.read(authProvider.notifier).refreshUser();
      messenger.showSnackBar(const SnackBar(content: Text('Photo updated.')));
    } on ApiException catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(error.message)));
    } catch (_) {
      messenger.showSnackBar(
        const SnackBar(content: Text('Could not upload that photo.')),
      );
    }
  }

  Future<void> _removeAvatar(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(apiClientProvider).removeAvatar();
      ref.invalidate(profileProvider);
      /*
       * Refresh AuthState as well. The avatar falls back to `user.avatarUrl`,
       * which is only written at sign-in, so without this a removed photo kept
       * rendering from the stale cached user and looked as though removal had
       * silently failed.
       */
      await ref.read(authProvider.notifier).refreshUser();
      messenger.showSnackBar(const SnackBar(content: Text('Photo removed.')));
    } on ApiException catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(error.message)));
    } catch (_) {
      messenger.showSnackBar(
        const SnackBar(content: Text('Could not remove that photo.')),
      );
    }
  }

  Future<void> _confirmSignOut(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AuraColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AuraRadius.lg),
        ),
        title: const Text(
          'Sign out?',
          style: TextStyle(fontFamily: 'Manrope', fontWeight: FontWeight.w600),
        ),
        content: const Text(
          'You can sign back in anytime — your account is the same on the website.',
          style: TextStyle(fontFamily: 'Manrope', fontSize: 13, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Stay'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text(
              'Sign out',
              style: TextStyle(color: AuraColors.destructive),
            ),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      // The dialog is async: a session expiry can rebuild the app to the welcome
      // screen and dispose this widget, making `ref` invalid ("Cannot use ref
      // after the widget was disposed").
      if (!context.mounted) return;
      await ref.read(authProvider.notifier).signOut();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final profile = ref.watch(profileProvider);
    final points = ref.watch(pointsProvider);
    final membership = ref.watch(membershipProvider);
    final notifications = ref.watch(notificationsProvider);
    final appointments = ref.watch(appointmentsProvider);
    final specialists = ref.watch(specialistsProvider);
    // Hidden until known to be available, so no dead control is shown.
    final canUpload = ref.watch(avatarUploadCapabilityProvider).value ?? false;

    final user = auth.user;
    final data = profile.value;
    final isPlus =
        data?.membershipTier == 'plus' || membership.value?.tier == 'plus';

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('You')),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(profileProvider);
          ref.invalidate(pointsProvider);
          ref.invalidate(membershipProvider);
          ref.invalidate(notificationsProvider);
          ref.invalidate(appointmentsProvider);
          await ref.read(profileProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            AuraSpace.lg,
            AuraSpace.sm,
            AuraSpace.lg,
            AuraSpace.xxxl,
          ),
          children: [
            // Identity
            AuraCard(
              child: Row(
                children: [
                  GestureDetector(
                    // Without an upload capability the tap would only ever
                    // produce a failure, so the gesture is disabled entirely.
                    onTap: canUpload ? () => _changeAvatar(context, ref) : null,
                    onLongPress: !canUpload
                        ? null
                        : () async {
                            if (!context.mounted) return;
                            final confirm = await showDialog<bool>(
                              context: context,
                              builder: (context) => AlertDialog(
                                backgroundColor: AuraColors.card,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(
                                    AuraRadius.lg,
                                  ),
                                ),
                                title: const Text(
                                  'Remove photo?',
                                  style: TextStyle(
                                    fontFamily: 'Manrope',
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                content: const Text(
                                  'Your initials will be shown instead.',
                                  style: TextStyle(
                                    fontFamily: 'Manrope',
                                    fontSize: 13,
                                  ),
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () =>
                                        Navigator.of(context).pop(false),
                                    child: const Text('Keep'),
                                  ),
                                  TextButton(
                                    onPressed: () =>
                                        Navigator.of(context).pop(true),
                                    child: const Text(
                                      'Remove',
                                      style: TextStyle(
                                        color: AuraColors.destructive,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            );
                            if (confirm == true && context.mounted) {
                              await _removeAvatar(context, ref);
                            }
                          },
                    child: Stack(
                      children: [
                        AuraAvatar(
                          name: data?.displayName ?? user?.displayName ?? 'A',
                          size: 56,
                          imageUrl: data?.avatarUrl ?? user?.avatarUrl,
                        ),
                        Positioned(
                          right: 0,
                          bottom: 0,
                          child: Container(
                            padding: const EdgeInsets.all(3),
                            decoration: const BoxDecoration(
                              color: AuraColors.card,
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.photo_camera_outlined,
                              size: 12,
                              color: AuraColors.accentForeground,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: AuraSpace.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          data?.displayName ?? user?.displayName ?? 'Member',
                          style: AuraText.h2,
                        ),
                        Text(user?.email ?? '', style: AuraText.tiny),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 6,
                          runSpacing: 4,
                          children: [
                            AuraBadge(
                              isPlus ? 'AuraPlus' : 'Free',
                              tone: isPlus
                                  ? AuraBadgeTone.lavender
                                  : AuraBadgeTone.neutral,
                            ),
                            AuraBadge(
                              ageBandLabel(
                                data?.ageBand ?? user?.ageBand ?? 'adult',
                              ),
                              tone: AuraBadgeTone.neutral,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // AuraPoints
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${points.value?.balance ?? data?.pointsBalance ?? 0}',
                              style: AuraText.display,
                            ),
                            Text(
                              'AuraPoints · earned for kindness',
                              style: AuraText.small,
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.auto_awesome,
                        size: 26,
                        color: AuraColors.lavender,
                      ),
                    ],
                  ),
                  const SizedBox(height: AuraSpace.md),
                  if (points.value?.badges.isNotEmpty ?? false) ...[
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final badge in points.value!.badges)
                          AuraBadge(badge.name),
                      ],
                    ),
                    const SizedBox(height: AuraSpace.md),
                  ] else
                    Text(
                      'Badges appear when you contribute kindly.',
                      style: AuraText.small,
                    ),
                  if (points.value?.policy.isNotEmpty ?? false)
                    Text(points.value!.policy, style: AuraText.tiny),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Membership
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AuraSectionTitle(
                    title: 'Membership',
                    subtitle: isPlus
                        ? 'AuraPlus is active on your account.'
                        : 'All essential safety features are free.',
                  ),
                  const SizedBox(height: AuraSpace.sm),
                  Text(
                    membership.value?.pricingLabel ?? 'Pricing to be announced',
                    style: AuraText.tiny,
                  ),
                  if (membership.value?.features.isNotEmpty ?? false) ...[
                    const SizedBox(height: AuraSpace.md),
                    for (final feature in membership.value!.features.take(5))
                      Padding(
                        padding: const EdgeInsets.only(bottom: 3),
                        child: Text('· $feature', style: AuraText.small),
                      ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Specialist support
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(
                    title: 'Specialist support',
                    subtitle: 'Professional sessions open after verification.',
                  ),
                  const SizedBox(height: AuraSpace.sm),
                  Text(
                    specialists.value?.bookingNotice ??
                        'Specialist sessions are not yet open.',
                    style: AuraText.small,
                  ),
                  const SizedBox(height: AuraSpace.md),
                  if (specialists.value?.items.isNotEmpty ?? false)
                    for (final specialist in specialists.value!.items.take(3))
                      Padding(
                        padding: const EdgeInsets.only(bottom: AuraSpace.sm),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    specialist.displayName,
                                    style: AuraText.small.copyWith(
                                      color: AuraColors.foreground,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    specialist.headline,
                                    style: AuraText.tiny,
                                  ),
                                ],
                              ),
                            ),
                            AuraBadge(
                              specialist.isDemo ? 'Demo' : 'Verified',
                              tone: specialist.isDemo
                                  ? AuraBadgeTone.warning
                                  : AuraBadgeTone.success,
                            ),
                          ],
                        ),
                      )
                  else
                    Text(
                      'No specialist profiles published yet.',
                      style: AuraText.small,
                    ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            /*
             * The website has a dedicated page for each of these. Without them
             * here, a member on the phone could not register for a workshop,
             * see anything beyond five notifications, or stop a renewal.
             */
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(title: 'Explore'),
                  const SizedBox(height: AuraSpace.sm),
                  _ShortcutRow(
                    icon: Icons.event_outlined,
                    label: 'Workshops',
                    detail: 'Guided sessions with specialists',
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const WorkshopsScreen(),
                      ),
                    ),
                  ),
                  const Divider(height: AuraSpace.lg),
                  _ShortcutRow(
                    icon: Icons.notifications_none_rounded,
                    label: 'Notifications',
                    detail: 'Everything AuraCare has sent you',
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const NotificationsScreen(),
                      ),
                    ),
                  ),
                  const Divider(height: AuraSpace.lg),
                  _ShortcutRow(
                    icon: Icons.workspace_premium_outlined,
                    label: 'Membership',
                    detail: isPlus ? 'AuraCare Plus' : 'AuraCare Free',
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const MembershipScreen(),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Appointments
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(title: 'Your sessions'),
                  const SizedBox(height: AuraSpace.sm),
                  if (appointments.value?.isNotEmpty ?? false) ...[
                    for (final appointment in appointments.value!.take(3))
                      Padding(
                        padding: const EdgeInsets.only(bottom: AuraSpace.sm),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    appointment.specialistName,
                                    style: AuraText.small.copyWith(
                                      color: AuraColors.foreground,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    DateFormat('d MMM · h:mm a')
                                        .format(appointment.startsAt.toLocal()),
                                    style: AuraText.tiny,
                                  ),
                                ],
                              ),
                            ),
                            AuraBadge(
                              statusLabel(appointment.status),
                              tone: AuraBadgeTone.neutral,
                            ),
                          ],
                        ),
                      ),
                    const SizedBox(height: AuraSpace.xs),
                  ] else
                    Text(
                      'No sessions booked. Your first sessions are free.',
                      style: AuraText.small,
                    ),
                  const SizedBox(height: AuraSpace.sm),
                  /*
                   * The rows above are a summary. Everything actionable — join the
                   * call, message the specialist, book another — lives on the
                   * sessions screen, because a profile card cannot carry it.
                   */
                  AuraButton(
                    label: 'Open sessions',
                    icon: Icons.calendar_month_outlined,
                    variant: AuraButtonVariant.secondary,
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const AppointmentsScreen(),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Notifications
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(title: 'Notifications'),
                  const SizedBox(height: AuraSpace.sm),
                  if (notifications.value?.isNotEmpty ?? false)
                    for (final notification in notifications.value!.take(5))
                      Padding(
                        padding: const EdgeInsets.only(bottom: AuraSpace.md),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              notification.title,
                              style: AuraText.small.copyWith(
                                color: AuraColors.foreground,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(notification.body, style: AuraText.tiny),
                          ],
                        ),
                      )
                  else
                    Text('Nothing new.', style: AuraText.small),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Safety
            AuraCard(
              color: AuraColors.lavenderSoft,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(title: 'Safety & privacy'),
                  const SizedBox(height: AuraSpace.sm),
                  Text(
                    'Private journals are encrypted and readable only by you. '
                    'Blocking and reporting are free on every plan. AuraCare is not '
                    'an emergency service and does not diagnose conditions.',
                    style: AuraText.small,
                  ),
                  const SizedBox(height: AuraSpace.sm),
                  Text(kEmergencyDisclaimer, style: AuraText.tiny),
                  if (user?.isMinor ?? false) ...[
                    const SizedBox(height: AuraSpace.md),
                    const Divider(height: 1),
                    const SizedBox(height: AuraSpace.md),
                    Text(
                      'Guardian access',
                      style: AuraText.small.copyWith(
                        color: AuraColors.foreground,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: AuraSpace.xs),
                    Text(
                      'Your guardian can be emailed a private link showing which '
                      'sessions you have booked. They cannot read your journal or '
                      'your messages.',
                      style: AuraText.tiny,
                    ),
                    const SizedBox(height: AuraSpace.sm),
                    const _GuardianAccessButton(),
                  ],
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.lg),

            AuraButton(
              label: 'Sign out',
              variant: AuraButtonVariant.secondary,
              onPressed: () => _confirmSignOut(context, ref),
            ),
            const SizedBox(height: AuraSpace.sm),
            TextButton(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const DeleteAccountScreen(),
                ),
              ),
              child: Text(
                'Delete my account',
                style: AuraText.small.copyWith(
                  color: AuraColors.mutedForeground,
                  decoration: TextDecoration.underline,
                ),
              ),
            ),
            const SizedBox(height: AuraSpace.md),
            Text(
              'AuraCare ${AppInfo.version} · Flutter',
              style: AuraText.tiny,
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

/// Emails the guardian a read-only session link.
///
/// Deliberately a button rather than something automatic: the member decides when
/// a guardian is given visibility, and the response says plainly what was shared.
class _GuardianAccessButton extends ConsumerStatefulWidget {
  const _GuardianAccessButton();

  @override
  ConsumerState<_GuardianAccessButton> createState() =>
      _GuardianAccessButtonState();
}

class _GuardianAccessButtonState extends ConsumerState<_GuardianAccessButton> {
  bool _busy = false;

  Future<void> _send() async {
    setState(() => _busy = true);
    try {
      final message = await ref.read(apiClientProvider).requestGuardianAccess();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    } on ApiException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error.message)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuraButton(
      label: 'Email my guardian a link',
      icon: Icons.mail_outline_rounded,
      variant: AuraButtonVariant.secondary,
      isLoading: _busy,
      onPressed: _send,
    );
  }
}

/// A single tappable row inside the profile shortcut card.
class _ShortcutRow extends StatelessWidget {
  const _ShortcutRow({
    required this.icon,
    required this.label,
    required this.detail,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final String detail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AuraRadius.sm),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AuraColors.accentForeground),
          const SizedBox(width: AuraSpace.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: AuraText.small.copyWith(
                    color: AuraColors.foreground,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(detail, style: AuraText.tiny),
              ],
            ),
          ),
          const Icon(
            Icons.chevron_right_rounded,
            size: 18,
            color: AuraColors.mutedForeground,
          ),
        ],
      ),
    );
  }
}
