import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// Full notification history.
///
/// The app previously showed five notifications inside the profile card with no
/// way to clear them or mark them read, while the website had a proper page.
/// Unread items stay visually distinct so a member can tell what is new after
/// returning to the app.
class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _busy = true);
    try {
      await action();
      ref.invalidate(notificationsProvider);
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final notifications = ref.watch(notificationsProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          notifications.maybeWhen(
            data: (items) => items.any((n) => !n.isRead)
                ? TextButton(
                    onPressed: _busy
                        ? null
                        : () => _run(
                            () => ref
                                .read(apiClientProvider)
                                .markAllNotificationsRead(),
                          ),
                    child: const Text('Mark all read'),
                  )
                : const SizedBox.shrink(),
            orElse: () => const SizedBox.shrink(),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(notificationsProvider);
          await ref.read(notificationsProvider.future);
        },
        child: notifications.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: const [
              AuraSkeleton(height: 70),
              SizedBox(height: AuraSpace.sm),
              AuraSkeleton(height: 70),
            ],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'Could not load notifications.',
              ),
            ],
          ),
          data: (items) {
            if (items.isEmpty) {
              return ListView(
                padding: const EdgeInsets.all(AuraSpace.lg),
                children: const [
                  SizedBox(height: AuraSpace.xxl),
                  AuraEmptyState(
                    title: 'Nothing new',
                    description:
                        'Session confirmations, workshop places and replies '
                        'arrive here.',
                    icon: Icons.notifications_none_rounded,
                  ),
                ],
              );
            }

            return ListView.separated(
              padding: const EdgeInsets.fromLTRB(
                AuraSpace.lg,
                AuraSpace.lg,
                AuraSpace.lg,
                AuraSpace.xxxl,
              ),
              itemCount: items.length,
              separatorBuilder: (_, _) => const SizedBox(height: AuraSpace.sm),
              itemBuilder: (context, index) {
                final n = items[index];
                return Dismissible(
                  key: ValueKey(n.id),
                  direction: DismissDirection.endToStart,
                  background: Container(
                    alignment: Alignment.centerRight,
                    padding: const EdgeInsets.only(right: AuraSpace.lg),
                    decoration: BoxDecoration(
                      color: AuraColors.destructive.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(AuraRadius.md),
                    ),
                    child: const Icon(
                      Icons.delete_outline_rounded,
                      color: AuraColors.destructive,
                    ),
                  ),
                  onDismissed: (_) => _run(
                    () => ref.read(apiClientProvider).deleteNotification(n.id),
                  ),
                  child: AuraCard(
                    color: n.isRead ? AuraColors.card : AuraColors.lavenderSoft,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(AuraRadius.md),
                      onTap: n.isRead
                          ? null
                          : () => _run(
                              () => ref
                                  .read(apiClientProvider)
                                  .markNotificationRead(n.id),
                            ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Padding(
                            padding: const EdgeInsets.only(top: 6),
                            child: Container(
                              width: 7,
                              height: 7,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: n.isRead
                                    ? AuraColors.border
                                    : AuraColors.primary,
                              ),
                            ),
                          ),
                          const SizedBox(width: AuraSpace.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  n.title,
                                  style: AuraText.small.copyWith(
                                    color: AuraColors.foreground,
                                    fontWeight: n.isRead
                                        ? FontWeight.w500
                                        : FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(n.body, style: AuraText.tiny),
                                const SizedBox(height: 4),
                                Text(
                                  DateFormat('d MMM · h:mm a')
                                      .format(n.createdAt.toLocal()),
                                  style: AuraText.tiny.copyWith(
                                    color: AuraColors.mutedForeground,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}
