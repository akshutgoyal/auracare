import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import '../compose/compose_screen.dart';
import '../feed/feed_screen.dart';

class CirclesScreen extends ConsumerStatefulWidget {
  const CirclesScreen({super.key});

  @override
  ConsumerState<CirclesScreen> createState() => _CirclesScreenState();
}

class _CirclesScreenState extends ConsumerState<CirclesScreen> {
  String? _error;
  String? _busySlug;

  Future<void> _join(Community community) async {
    setState(() {
      _busySlug = community.slug;
      _error = null;
    });
    try {
      await ref.read(apiClientProvider).joinCommunity(community.slug);
      ref.invalidate(communitiesProvider);
      ref.invalidate(dashboardProvider);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busySlug = null);
    }
  }

  Future<void> _leave(Community community) async {
    setState(() {
      _busySlug = community.slug;
      _error = null;
    });
    try {
      await ref.read(apiClientProvider).leaveCommunity(community.slug);
      ref.invalidate(communitiesProvider);
      ref.invalidate(dashboardProvider);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busySlug = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final communities = ref.watch(communitiesProvider);
    final joined = communities.value?.where((c) => c.isMember).toList() ?? [];

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(
        title: const Text('AuraCircles'),
        actions: [
          IconButton(
            tooltip: 'Open feed',
            onPressed: () => Navigator.of(
              context,
            ).push(MaterialPageRoute<void>(builder: (_) => const FeedScreen())),
            icon: const Icon(Icons.dynamic_feed_outlined),
          ),
        ],
      ),
      floatingActionButton: joined.isEmpty
          ? null
          : FloatingActionButton.extended(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => const ComposeScreen()),
              ),
              backgroundColor: AuraColors.accentForeground,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add),
              label: const Text(
                'Share',
                style: TextStyle(
                  fontFamily: 'Manrope',
                  fontWeight: FontWeight.w600,
                  fontSize: 13,
                ),
              ),
            ),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(communitiesProvider);
          await ref.read(communitiesProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            AuraSpace.lg,
            AuraSpace.sm,
            AuraSpace.lg,
            100,
          ),
          children: [
            Text(
              'You only see spaces that match your age group. Moderated, always.',
              style: AuraText.small,
            ),
            const SizedBox(height: AuraSpace.lg),
            if (_error != null) ...[
              AuraErrorBanner(_error!),
              const SizedBox(height: AuraSpace.lg),
            ],
            communities.when(
              loading: () => const Column(
                children: [
                  AuraSkeleton(height: 140),
                  SizedBox(height: AuraSpace.md),
                  AuraSkeleton(height: 140),
                ],
              ),
              error: (error, _) => AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'We could not load your circles.',
              ),
              data: (items) {
                if (items.isEmpty) {
                  return const AuraEmptyState(
                    icon: Icons.groups_outlined,
                    title: 'No circles available',
                    description:
                        'Circles open for your age group will appear here.',
                  );
                }
                return Column(
                  children: [
                    for (final community in items) ...[
                      _CommunityCard(
                        community: community,
                        isBusy: _busySlug == community.slug,
                        onJoin: () => _join(community),
                        onLeave: () => _leave(community),
                      ),
                      const SizedBox(height: AuraSpace.md),
                    ],
                  ],
                );
              },
            ),
            const SizedBox(height: AuraSpace.lg),
            const AuraNotice(
              message:
                  'AuraCare places minors and adults in separate communities. If a '
                  'community is ever misconfigured for both, it is closed to everyone.',
            ),
          ],
        ),
      ),
    );
  }
}

class _CommunityCard extends StatelessWidget {
  const _CommunityCard({
    required this.community,
    required this.isBusy,
    required this.onJoin,
    required this.onLeave,
  });

  final Community community;
  final bool isBusy;
  final VoidCallback onJoin;
  final VoidCallback onLeave;

  @override
  Widget build(BuildContext context) {
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(community.name, style: AuraText.h3),
                    const SizedBox(height: 1),
                    Text(
                      community.category,
                      style: AuraText.tiny.copyWith(
                        color: AuraColors.accentForeground,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              if (community.isMember)
                const AuraBadge('Joined', tone: AuraBadgeTone.success),
            ],
          ),
          const SizedBox(height: AuraSpace.sm),
          Text(community.description, style: AuraText.small),
          const SizedBox(height: AuraSpace.sm),
          Row(
            children: [
              Text('${community.memberCount} members', style: AuraText.tiny),
              const SizedBox(width: AuraSpace.lg),
              Text('${community.postCount} posts', style: AuraText.tiny),
            ],
          ),
          const SizedBox(height: AuraSpace.md),
          Row(
            children: [
              Expanded(
                child: community.isMember
                    ? AuraButton(
                        label: 'Open feed',
                        variant: AuraButtonVariant.secondary,
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => FeedScreen(
                              communityId: community.id,
                              communityName: community.name,
                            ),
                          ),
                        ),
                      )
                    : AuraButton(
                        label: 'Join circle',
                        isLoading: isBusy,
                        onPressed: onJoin,
                      ),
              ),
              if (community.isMember) ...[
                const SizedBox(width: AuraSpace.sm),
                SizedBox(
                  width: 104,
                  child: AuraButton(
                    label: 'Leave',
                    variant: AuraButtonVariant.ghost,
                    isLoading: isBusy,
                    onPressed: onLeave,
                  ),
                ),
              ],
            ],
          ),
          if (community.guidelines.isNotEmpty) ...[
            const SizedBox(height: AuraSpace.md),
            const Divider(),
            const SizedBox(height: AuraSpace.sm),
            Text(
              'GUIDELINES',
              style: AuraText.eyebrow.copyWith(color: AuraColors.foreground),
            ),
            const SizedBox(height: 4),
            for (final guideline in community.guidelines.take(2))
              Padding(
                padding: const EdgeInsets.only(bottom: 2),
                child: Text('· $guideline', style: AuraText.tiny),
              ),
          ],
        ],
      ),
    );
  }
}
