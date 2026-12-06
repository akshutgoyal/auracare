import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/support_mode.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

class PostScreen extends ConsumerStatefulWidget {
  const PostScreen({super.key, required this.postId});

  final String postId;

  @override
  ConsumerState<PostScreen> createState() => _PostScreenState();
}

class _PostScreenState extends ConsumerState<PostScreen> {
  final _reply = TextEditingController();
  String? _error;
  bool _sending = false;
  bool _showReports = false;

  @override
  void initState() {
    super.initState();
    /*
     * "Post reply" is enabled based on `_reply.text`, read during build, so the
     * screen must rebuild as the member types. Without this the button stayed
     * disabled and replies could not be posted at all.
     */
    _reply.addListener(_refresh);
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _reply.removeListener(_refresh);
    _reply.dispose();
    super.dispose();
  }

  Future<void> _appreciate() async {
    try {
      await ref.read(apiClientProvider).appreciate(widget.postId);
      ref.invalidate(postProvider(widget.postId));
      // The feed carries its own likeCount/commentCount, so it has to be
      // refreshed too or returning to the feed shows stale numbers.
      ref.invalidate(feedProvider);
      ref.invalidate(dashboardProvider);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  Future<void> _sendReply() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref.read(apiClientProvider).addComment(widget.postId, _reply.text);
      _reply.clear();
      ref.invalidate(commentsProvider(widget.postId));
      ref.invalidate(postProvider(widget.postId));
      // Same reason as _appreciate: the feed's comment count is cached.
      ref.invalidate(feedProvider);
      ref.invalidate(dashboardProvider);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _report(ReportCategory category) async {
    setState(() => _showReports = false);
    try {
      await ref
          .read(apiClientProvider)
          .report(
            targetType: 'post',
            targetId: widget.postId,
            category: category.value,
            reason: 'Reported from the mobile app for moderator review.',
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Report sent. Our moderation team will review this. If someone is in '
            'immediate danger, contact local emergency services.',
          ),
        ),
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error.message)));
    }
  }

  Future<void> _block(String userId) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AuraColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AuraRadius.lg),
        ),
        title: const Text(
          'Block this member?',
          style: TextStyle(fontFamily: 'Manrope', fontWeight: FontWeight.w600),
        ),
        content: const Text(
          'Their posts and replies will be hidden from you. Blocking is always '
          'available and cannot be used against you.',
          style: TextStyle(fontFamily: 'Manrope', fontSize: 13, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text(
              'Block',
              style: TextStyle(color: AuraColors.destructive),
            ),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    try {
      await ref.read(apiClientProvider).blockUser(userId);
      ref.invalidate(feedProvider);
      ref.invalidate(dashboardProvider);
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Blocked. Their content is now hidden.')),
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final post = ref.watch(postProvider(widget.postId));
    final comments = ref.watch(commentsProvider(widget.postId));

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Post')),
      body: post.when(
        loading: () => const Padding(
          padding: EdgeInsets.all(AuraSpace.lg),
          child: Column(
            children: [
              AuraSkeleton(height: 160),
              SizedBox(height: AuraSpace.md),
              AuraSkeleton(height: 80),
            ],
          ),
        ),
        error: (error, _) => Padding(
          padding: const EdgeInsets.all(AuraSpace.lg),
          child: AuraErrorBanner(
            error is ApiException ? error.message : 'This post is unavailable.',
          ),
        ),
        data: (data) {
          final preference = SupportPreference.fromValue(
            data.supportPreference,
          );

          return ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              if (_error != null) ...[
                AuraErrorBanner(_error!),
                const SizedBox(height: AuraSpace.md),
              ],

              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            data.communityName,
                            style: AuraText.tiny.copyWith(
                              color: AuraColors.accentForeground,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        Text(
                          DateFormat('d MMM').format(data.createdAt),
                          style: AuraText.tiny,
                        ),
                      ],
                    ),
                    const SizedBox(height: AuraSpace.sm),
                    Text(data.title, style: AuraText.h2),
                    const SizedBox(height: AuraSpace.sm),
                    Text(data.body, style: AuraText.body.copyWith(height: 1.6)),
                    const SizedBox(height: AuraSpace.sm),
                    Text('Shared by ${data.authorName}', style: AuraText.tiny),
                    const SizedBox(height: AuraSpace.md),

                    // Support preference is shown with guidance so replies match
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(AuraSpace.md),
                      decoration: BoxDecoration(
                        color: AuraColors.lavenderSoft,
                        borderRadius: BorderRadius.circular(AuraRadius.md),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            preference.label,
                            style: AuraText.small.copyWith(
                              color: AuraColors.accentForeground,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(preference.replyGuidance, style: AuraText.tiny),
                        ],
                      ),
                    ),
                    const SizedBox(height: AuraSpace.md),

                    Row(
                      children: [
                        _ActionButton(
                          icon: data.hasLiked
                              ? Icons.favorite
                              : Icons.favorite_border,
                          label: '${data.likeCount}',
                          active: data.hasLiked,
                          onTap: _appreciate,
                        ),
                        const SizedBox(width: AuraSpace.lg),
                        _ActionButton(
                          icon: Icons.flag_outlined,
                          label: 'Report',
                          onTap: () =>
                              setState(() => _showReports = !_showReports),
                        ),
                        const SizedBox(width: AuraSpace.lg),
                        _ActionButton(
                          icon: Icons.person_remove_outlined,
                          label: 'Block',
                          onTap: () => _block(data.authorId),
                        ),
                      ],
                    ),

                    if (_showReports) ...[
                      const SizedBox(height: AuraSpace.md),
                      const Divider(),
                      const SizedBox(height: AuraSpace.sm),
                      Text(
                        'What is wrong?',
                        style: AuraText.label.copyWith(fontSize: 12),
                      ),
                      for (final category in ReportCategory.values)
                        InkWell(
                          onTap: () => _report(category),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    category.label,
                                    style: AuraText.small.copyWith(
                                      color: AuraColors.mutedForeground,
                                    ),
                                  ),
                                ),
                                const Icon(
                                  Icons.chevron_right,
                                  size: 16,
                                  color: AuraColors.mutedForeground,
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: AuraSpace.lg),

              Text(
                'Replies (${comments.value?.length ?? 0})',
                style: AuraText.h3,
              ),
              const SizedBox(height: AuraSpace.sm),

              comments.when(
                loading: () => const AuraSkeleton(height: 60),
                error: (_, _) =>
                    const AuraErrorBanner('Replies could not be loaded.'),
                data: (items) {
                  if (items.isEmpty) {
                    return Padding(
                      padding: const EdgeInsets.symmetric(
                        vertical: AuraSpace.lg,
                      ),
                      child: Text(
                        'No replies yet. You could be the first to respond kindly.',
                        style: AuraText.small,
                        textAlign: TextAlign.center,
                      ),
                    );
                  }
                  return Column(
                    children: [
                      for (final comment in items) ...[
                        AuraCard(
                          padding: const EdgeInsets.all(AuraSpace.md),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      comment.authorName,
                                      style: AuraText.small.copyWith(
                                        color: AuraColors.foreground,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  Text(
                                    DateFormat('d MMM')
                                        .format(comment.createdAt),
                                    style: AuraText.tiny,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(comment.body, style: AuraText.small),
                            ],
                          ),
                        ),
                        const SizedBox(height: AuraSpace.sm),
                      ],
                    ],
                  );
                },
              ),
              const SizedBox(height: AuraSpace.md),

              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    AuraField(
                      label: 'Add a reply',
                      hint: 'Respect the support preference above.',
                      child: AuraInput(
                        controller: _reply,
                        placeholder: 'Write something kind and specific…',
                        maxLines: 4,
                        maxLength: 2000,
                        textCapitalization: TextCapitalization.sentences,
                      ),
                    ),
                    const SizedBox(height: AuraSpace.md),
                    AuraButton(
                      label: 'Post reply',
                      isLoading: _sending,
                      onPressed: _reply.text.trim().isEmpty ? null : _sendReply,
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _ActionButton extends StatelessWidget {
  const _ActionButton({
    required this.icon,
    required this.label,
    required this.onTap,
    this.active = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool active;

  @override
  Widget build(BuildContext context) {
    final color = active
        ? AuraColors.accentForeground
        : AuraColors.mutedForeground;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AuraRadius.sm),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
        child: Row(
          children: [
            Icon(icon, size: 18, color: color),
            const SizedBox(width: 5),
            Text(
              label,
              style: AuraText.tiny.copyWith(
                color: color,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
