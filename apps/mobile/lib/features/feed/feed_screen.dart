import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/support_mode.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import '../compose/compose_screen.dart';
import '../post/post_screen.dart';

/// Full community feed, opened from home or circles.
class FeedScreen extends ConsumerWidget {
  const FeedScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feed = ref.watch(feedProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(
        title: const Text('Your feed'),
        actions: [
          IconButton(
            tooltip: 'Share something',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const ComposeScreen()),
            ),
            icon: const Icon(Icons.edit_outlined),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(feedProvider);
          await ref.read(feedProvider.future);
        },
        child: feed.when(
          loading: () => const Padding(
            padding: EdgeInsets.all(AuraSpace.lg),
            child: Column(
              children: [
                AuraSkeleton(height: 120),
                SizedBox(height: AuraSpace.md),
                AuraSkeleton(height: 120),
              ],
            ),
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'The feed is unavailable right now.',
              ),
            ],
          ),
          data: (page) {
            if (page.items.isEmpty) {
              return ListView(
                padding: const EdgeInsets.all(AuraSpace.lg),
                children: const [
                  AuraEmptyState(
                    title: 'Nothing here yet',
                    description: 'When people share in your circles, their posts appear here.',
                  ),
                ],
              );
            }

            return ListView.separated(
              padding: const EdgeInsets.all(AuraSpace.lg),
              itemCount: page.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: AuraSpace.md),
              itemBuilder: (context, i) {
                final post = page.items[i];
                final preference = SupportPreference.fromValue(
                  post.supportPreference,
                );

                return AuraCard(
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
                          Text(
                            DateFormat('d MMM').format(post.createdAt),
                            style: AuraText.tiny,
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
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: AuraSpace.sm),
                      Wrap(
                        spacing: AuraSpace.sm,
                        runSpacing: AuraSpace.xs,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          AuraBadge(preference.shortLabel),
                          Text(preference.hint, style: AuraText.tiny),
                        ],
                      ),
                      const SizedBox(height: AuraSpace.sm),
                      const Divider(),
                      const SizedBox(height: AuraSpace.xs),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              post.authorName,
                              style: AuraText.tiny.copyWith(
                                color: AuraColors.mutedForeground,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          Icon(
                            Icons.chat_bubble_outline,
                            size: 13,
                            color: AuraColors.mutedForeground,
                          ),
                          const SizedBox(width: 4),
                          Text('${post.commentCount}', style: AuraText.tiny),
                          const SizedBox(width: AuraSpace.md),
                          Icon(
                            Icons.favorite_border,
                            size: 13,
                            color: AuraColors.mutedForeground,
                          ),
                          const SizedBox(width: 4),
                          Text('${post.likeCount}', style: AuraText.tiny),
                        ],
                      ),
                    ],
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
