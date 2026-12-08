import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/support_mode.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import '../appointments/appointments_screen.dart';
import '../feed/feed_screen.dart';
import '../post/post_screen.dart';
import '../specialists/specialists_screen.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  String _greeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final dashboard = ref.watch(dashboardProvider);
    final feed = ref.watch(feedProvider);
    final user = auth.user;

    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(dashboardProvider);
          ref.invalidate(feedProvider);
          await ref.read(dashboardProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            AuraSpace.lg,
            AuraSpace.lg,
            AuraSpace.lg,
            AuraSpace.xxxl,
          ),
          children: [
            AuraBackdrop(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            AuraEyebrow(_greeting()),
                            const SizedBox(height: 10),
                            AuraGradientHeading(
                              solid: 'Hello,',
                              emphasis:
                                  '${user?.displayName.split(' ').first ?? 'there'}.',
                              style: AuraText.h1,
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'You deserve to be heard.',
                              style: AuraText.small.copyWith(
                                fontStyle: FontStyle.italic,
                              ),
                            ),
                          ],
                        ),
                      ),
                      _NotificationBell(
                        count: dashboard.value?.unreadNotifications ?? 0,
                        onTap: () => _openNotifications(context),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.lg),

            /*
             * Pending guardian consent.
             *
             * Shown because posting is blocked server-side until a guardian
             * approves, and without an explanation the member just sees every
             * post attempt fail. Offers a resend since the email may have been
             * filtered or expired after seven days.
             */
            if (user?.guardianPending ?? false) ...[
              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(
                          Icons.family_restroom_rounded,
                          size: 20,
                          color: AuraColors.accentForeground,
                        ),
                        const SizedBox(width: AuraSpace.sm),
                        Expanded(
                          child: Text(
                            'Waiting for your guardian',
                            style: AuraText.h3,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AuraSpace.sm),
                    Text(
                      'A parent or guardian needs to approve this account before you can post. '
                      'You can still read your circles and use your journal.',
                      style: AuraText.small,
                    ),
                    const SizedBox(height: AuraSpace.md),
                    const _ResendConsentButton(),
                  ],
                ),
              ),
              const SizedBox(height: AuraSpace.lg),
            ],

            // AuraCheck hero
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AuraSpace.lg),
              decoration: BoxDecoration(
                gradient: AuraColors.primaryGradient,
                borderRadius: BorderRadius.circular(AuraRadius.card),
                boxShadow: AuraShadow.glow,
              ),
              child: Stack(
                children: [
                  Positioned(
                    right: -30,
                    top: -40,
                    child: IgnorePointer(
                      child: Container(
                        width: 140,
                        height: 140,
                        decoration: BoxDecoration(
                          color: AuraColors.sky.withValues(alpha: 0.28),
                          shape: BoxShape.circle,
                        ),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'AURACHECK',
                              style: AuraText.eyebrow.copyWith(
                                color: Colors.white.withValues(alpha: 0.65),
                              ),
                            ),
                            const SizedBox(height: AuraSpace.xs),
                            Text(
                              dashboard.value?.checkedInToday == true
                                  ? 'You checked in today.'
                                  : 'How are you, really?',
                              style: AuraText.h2.copyWith(color: Colors.white),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              dashboard.value?.checkedInToday == true
                                  ? 'No streaks to keep. Come back when it is useful.'
                                  : 'A quiet two-minute reflection. Just for you.',
                              style: AuraText.small.copyWith(
                                color: Colors.white.withValues(alpha: 0.82),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Icon(
                        Icons.wb_sunny_rounded,
                        size: 42,
                        color: Colors.white.withValues(alpha: 0.5),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Stats
            dashboard.when(
              loading: () => const Row(
                children: [
                  Expanded(child: AuraSkeleton(height: 92)),
                  SizedBox(width: AuraSpace.md),
                  Expanded(child: AuraSkeleton(height: 92)),
                  SizedBox(width: AuraSpace.md),
                  Expanded(child: AuraSkeleton(height: 92)),
                ],
              ),
              error: (_, _) => const AuraErrorBanner(
                'We could not load your summary just now.',
              ),
              data: (data) => Row(
                children: [
                  AuraStatTile(
                    icon: Icons.auto_awesome_outlined,
                    value: '${data.auraPoints}',
                    label: 'AuraPoints',
                  ),
                  const SizedBox(width: AuraSpace.md),
                  AuraStatTile(
                    icon: Icons.people_outline_rounded,
                    value: '${data.circlesJoined}',
                    label: 'Circles',
                  ),
                  const SizedBox(width: AuraSpace.md),
                  AuraStatTile(
                    icon: Icons.calendar_today_outlined,
                    value: '${data.upcomingAppointments}',
                    label: 'Sessions',
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // Membership
            dashboard.maybeWhen(
              data: (data) {
                final isPlus = data.membershipTier == 'plus';
                return AuraCard(
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isPlus ? 'AuraCare Plus' : 'AuraCare Free',
                              style: AuraText.h3,
                            ),
                            const SizedBox(height: 2),
                            Text(
                              isPlus
                                  ? 'Workshops, guided activities and specialist access included.'
                                  : 'All essential safety features are included, always.',
                              style: AuraText.small,
                            ),
                            const SizedBox(height: AuraSpace.xs),
                            Text(data.pricingLabel, style: AuraText.tiny),
                          ],
                        ),
                      ),
                      AuraBadge(
                        isPlus ? 'Plus' : 'Free',
                        tone: isPlus
                            ? AuraBadgeTone.lavender
                            : AuraBadgeTone.neutral,
                      ),
                    ],
                  ),
                );
              },
              orElse: () => const SizedBox.shrink(),
            ),
            const SizedBox(height: AuraSpace.md),

            /*
             * Specialist support gets a permanent entry point rather than living
             * only inside the profile tab. It is the paid feature members most
             * often look for, and burying it three taps deep hid the free-session
             * offer entirely.
             */
            AuraCard(
              child: InkWell(
                borderRadius: BorderRadius.circular(AuraRadius.md),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => const SpecialistsScreen(),
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: const BoxDecoration(
                        color: AuraColors.lavenderSoft,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.support_agent_rounded,
                        size: 20,
                        color: AuraColors.accentForeground,
                      ),
                    ),
                    const SizedBox(width: AuraSpace.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Talk to a specialist', style: AuraText.h3),
                          Text(
                            'Your first sessions are free, and you can message '
                            'before and after.',
                            style: AuraText.tiny,
                          ),
                        ],
                      ),
                    ),
                    TextButton(
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const AppointmentsScreen(),
                        ),
                      ),
                      child: const Text(
                        'My sessions',
                        style: TextStyle(
                          fontFamily: 'Manrope',
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AuraColors.accentForeground,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: AuraSpace.xl),

            Row(
              children: [
                Expanded(
                  child: Text('Recent in your circles', style: AuraText.h3),
                ),
                TextButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(builder: (_) => const FeedScreen()),
                  ),
                  child: const Text(
                    'See all',
                    style: TextStyle(
                      fontFamily: 'Manrope',
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AuraColors.accentForeground,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AuraSpace.sm),

            feed.when(
              loading: () => const Column(
                children: [
                  AuraSkeleton(height: 110),
                  SizedBox(height: AuraSpace.md),
                  AuraSkeleton(height: 110),
                ],
              ),
              error: (_, _) =>
                  const AuraErrorBanner('Your feed is unavailable right now.'),
              data: (page) {
                if (page.items.isEmpty) {
                  return const AuraEmptyState(
                    title: 'Your feed is quiet',
                    description:
                        'Join a circle to see what people are sharing.',
                  );
                }
                return Column(
                  children: [
                    for (final post in page.items.take(4)) ...[
                      AuraCard(
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => PostScreen(postId: post.id),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    post.communityName,
                                    style: AuraText.tiny.copyWith(
                                      color: AuraColors.accentForeground,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                AuraBadge(
                                  SupportPreference.fromValue(
                                    post.supportPreference,
                                  ).shortLabel,
                                  tone: AuraBadgeTone.neutral,
                                ),
                              ],
                            ),
                            const SizedBox(height: AuraSpace.sm),
                            Text(
                              post.title,
                              style: AuraText.h3,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            const SizedBox(height: 4),
                            Text(
                              post.body,
                              style: AuraText.small,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            const SizedBox(height: AuraSpace.sm),
                            Row(
                              children: [
                                Icon(
                                  Icons.chat_bubble_outline,
                                  size: 13,
                                  color: AuraColors.mutedForeground,
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  '${post.commentCount}',
                                  style: AuraText.tiny,
                                ),
                                const SizedBox(width: AuraSpace.md),
                                Icon(
                                  Icons.favorite_border,
                                  size: 13,
                                  color: AuraColors.mutedForeground,
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  '${post.likeCount} appreciations',
                                  style: AuraText.tiny,
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AuraSpace.md),
                    ],
                  ],
                );
              },
            ),
            const SizedBox(height: AuraSpace.lg),
            Text(
              kEmergencyDisclaimer,
              style: AuraText.tiny,
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  void _openNotifications(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const NotificationsScreen()),
    );
  }
}

class _NotificationBell extends StatelessWidget {
  const _NotificationBell({required this.count, required this.onTap});

  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AuraRadius.pill),
      child: Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          color: AuraColors.card,
          shape: BoxShape.circle,
          border: Border.all(color: AuraColors.border),
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            const Icon(
              Icons.notifications_outlined,
              size: 20,
              color: AuraColors.foreground,
            ),
            if (count > 0)
              Positioned(
                top: 8,
                right: 8,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  constraints: const BoxConstraints(minWidth: 15),
                  height: 15,
                  decoration: const BoxDecoration(
                    color: AuraColors.destructive,
                    borderRadius: BorderRadius.all(Radius.circular(8)),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    '$count',
                    style: const TextStyle(
                      fontFamily: 'Manrope',
                      fontSize: 8.5,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Notifications list, reachable from the home header.
class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  /// Guards against repeating the write when the provider rebuilds.
  bool _marked = false;

  @override
  void initState() {
    super.initState();
    // Mark on open. Previously nothing ever called markNotificationRead, so
    // unread styling and the bell badge were write-once and never cleared.
    WidgetsBinding.instance.addPostFrameCallback((_) => _markUnreadAsRead());
  }

  Future<void> _markUnreadAsRead() async {
    if (_marked) return;
    final items = ref.read(notificationsProvider).value;
    if (items == null || items.isEmpty) return;
    final unread = items.where((n) => !n.isRead).toList(growable: false);
    if (unread.isEmpty) {
      _marked = true;
      return;
    }
    _marked = true;
    try {
      final api = ref.read(apiClientProvider);
      for (final notification in unread) {
        await api.markNotificationRead(notification.id);
      }
      if (!mounted) return;
      ref.invalidate(notificationsProvider);
      ref.invalidate(dashboardProvider);
    } catch (_) {
      // Leave the badge as-is; the list still renders. Retrying on next open is
      // better than blocking the screen on a cosmetic write.
      _marked = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final notifications = ref.watch(notificationsProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Notifications')),
      body: notifications.when(
        loading: () => const Padding(
          padding: EdgeInsets.all(AuraSpace.lg),
          child: Column(
            children: [
              AuraSkeleton(height: 80),
              SizedBox(height: AuraSpace.md),
              AuraSkeleton(height: 80),
            ],
          ),
        ),
        error: (_, _) => const Padding(
          padding: EdgeInsets.all(AuraSpace.lg),
          child: AuraErrorBanner('We could not load your notifications.'),
        ),
        data: (items) {
          if (items.isEmpty) {
            return const Padding(
              padding: EdgeInsets.all(AuraSpace.lg),
              child: AuraEmptyState(
                icon: Icons.notifications_none_rounded,
                title: 'Nothing new',
                description: 'Announcements, appointment reminders and membership updates appear here.',
              ),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(AuraSpace.lg),
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: AuraSpace.md),
            itemBuilder: (context, i) {
              final n = items[i];
              return AuraCard(
                borderColor: n.isRead ? null : AuraColors.lavender,
                color: n.isRead ? AuraColors.card : AuraColors.background,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        if (!n.isRead) ...[
                          Container(
                            width: 6,
                            height: 6,
                            decoration: const BoxDecoration(
                              color: AuraColors.accentForeground,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 6),
                        ],
                        Expanded(child: Text(n.title, style: AuraText.h3)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(n.body, style: AuraText.small),
                    const SizedBox(height: AuraSpace.xs),
                    Text(
                      '${n.type.replaceAll('_', ' ')} · '
                      '${DateFormat('d MMM · HH:mm').format(n.createdAt)}',
                      style: AuraText.tiny,
                    ),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}

/// Resends the guardian consent email, with its own loading state.
///
/// Split out so the home screen stays a [ConsumerWidget]; only this control needs
/// local state.
class _ResendConsentButton extends ConsumerStatefulWidget {
  const _ResendConsentButton();

  @override
  ConsumerState<_ResendConsentButton> createState() =>
      _ResendConsentButtonState();
}

class _ResendConsentButtonState extends ConsumerState<_ResendConsentButton> {
  bool _busy = false;

  Future<void> _resend() async {
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(apiClientProvider).resendGuardianConsent();
      messenger.showSnackBar(
        const SnackBar(content: Text('Consent email sent again.')),
      );
    } on ApiException catch (error) {
      messenger.showSnackBar(SnackBar(content: Text(error.message)));
    } catch (_) {
      messenger.showSnackBar(
        const SnackBar(
          content: Text('Could not send the email. Try again later.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuraButton(
      label: 'Resend the consent email',
      variant: AuraButtonVariant.secondary,
      expand: false,
      isLoading: _busy,
      onPressed: _resend,
    );
  }
}
