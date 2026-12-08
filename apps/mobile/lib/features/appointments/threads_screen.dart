import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import 'messages_screen.dart';

/// All of the member's specialist conversations.
///
/// Reachable from the sessions screen, but also worth having on its own: a member
/// mid-conversation should not have to remember which appointment it belongs to.
class ThreadsScreen extends ConsumerWidget {
  const ThreadsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final threads = ref.watch(threadsProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Messages')),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(threadsProvider);
          await ref.read(threadsProvider.future);
        },
        child: threads.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: const [
              AuraSkeleton(height: 72),
              SizedBox(height: AuraSpace.sm),
              AuraSkeleton(height: 72),
            ],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'Could not load your messages.',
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
                    title: 'No conversations yet',
                    description:
                        'A conversation opens once a specialist confirms your '
                        'session. It stays open for two weeks afterwards.',
                    icon: Icons.chat_bubble_outline_rounded,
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
                final thread = items[index];
                return AuraCard(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(AuraRadius.md),
                    onTap: () async {
                      await Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => ThreadScreen(threadId: thread.id),
                        ),
                      );
                      ref.invalidate(threadsProvider);
                    },
                    child: Row(
                      children: [
                        AuraAvatar(name: thread.counterpartName, size: 40),
                        const SizedBox(width: AuraSpace.md),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(thread.counterpartName, style: AuraText.h3),
                              Text(
                                thread.lastMessageAt == null
                                    ? 'No messages yet'
                                    : 'Last message ${DateFormat('d MMM · h:mm a').format(thread.lastMessageAt!.toLocal())}',
                                style: AuraText.tiny,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ],
                          ),
                        ),
                        if (thread.unread > 0)
                          AuraBadge(
                            '${thread.unread} new',
                            tone: AuraBadgeTone.lavender,
                          ),
                      ],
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
