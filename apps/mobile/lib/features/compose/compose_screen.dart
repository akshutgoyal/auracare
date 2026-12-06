import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/support_mode.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// Create a post.
///
/// Support Mode is mandatory: the API rejects a post without it, and the choice
/// is shown to everyone who replies, so it cannot be defaulted silently.
class ComposeScreen extends ConsumerStatefulWidget {
  const ComposeScreen({super.key});

  @override
  ConsumerState<ComposeScreen> createState() => _ComposeScreenState();
}

class _ComposeScreenState extends ConsumerState<ComposeScreen> {
  final _title = TextEditingController();
  final _body = TextEditingController();

  String? _communityId;
  SupportPreference? _preference;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _title.addListener(_refresh);
    _body.addListener(_refresh);
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  /// The circle to publish to.
  ///
  /// Resolved against the member's current memberships rather than trusted from
  /// `_communityId`, which was assigned during `build` and never revalidated: a
  /// member who left a circle while a draft was open still had it selected, and
  /// publishing then failed on the server with an obscure error.
  String? get _effectiveCommunityId {
    final joined = ref
        .read(communitiesProvider)
        .value
        ?.where((c) => c.isMember);
    if (joined == null || joined.isEmpty) return null;
    final ids = joined.map((c) => c.id).toSet();
    if (_communityId != null && ids.contains(_communityId)) return _communityId;
    return joined.first.id;
  }

  bool get _hasCommunity => _effectiveCommunityId != null;

  bool get _canPublish =>
      _hasCommunity &&
      _title.text.trim().length >= 3 &&
      _body.text.trim().length >= 10 &&
      _preference != null;

  Future<void> _publish() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .createPost(
            communityId: _effectiveCommunityId!,
            title: _title.text,
            body: _body.text,
            supportPreference: _preference!.value,
          );
      ref.invalidate(feedProvider);
      ref.invalidate(dashboardProvider);
      if (!mounted) return;
      Navigator.of(context).pop();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final communities = ref.watch(communitiesProvider);
    final joined = communities.value?.where((c) => c.isMember).toList() ?? [];

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Share something')),
      body: ListView(
        padding: const EdgeInsets.all(AuraSpace.lg),
        children: [
          if (_error != null) ...[
            AuraErrorBanner(_error!),
            const SizedBox(height: AuraSpace.lg),
          ],

          if (joined.isEmpty)
            const AuraEmptyState(
              icon: Icons.groups_outlined,
              title: 'Join a circle first',
              description: 'You can post inside circles you have joined. Browse Circles to find yours.',
            )
          else ...[
            const AuraSectionTitle(
              title: 'Where are you sharing?',
              subtitle: 'You can post in circles you have joined.',
            ),
            const SizedBox(height: AuraSpace.md),
            for (final community in joined) ...[
              _RadioTile(
                selected: _communityId == community.id,
                title: community.name,
                onTap: () => setState(() => _communityId = community.id),
              ),
              const SizedBox(height: AuraSpace.sm),
            ],
            const SizedBox(height: AuraSpace.md),

            AuraCard(
              child: Column(
                children: [
                  AuraField(
                    label: 'Title',
                    required: true,
                    child: AuraInput(
                      controller: _title,
                      placeholder: 'A short, honest headline',
                      maxLength: 120,
                      textCapitalization: TextCapitalization.sentences,
                    ),
                  ),
                  const SizedBox(height: AuraSpace.lg),
                  AuraField(
                    label: 'What is on your mind?',
                    required: true,
                    child: AuraInput(
                      controller: _body,
                      placeholder:
                          'You do not need to make it neat. Just start.',
                      maxLines: 7,
                      maxLength: 5000,
                      textCapitalization: TextCapitalization.sentences,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(
                    title: 'What kind of support do you want?',
                    subtitle:
                        'Required. Everyone who replies will see your choice.',
                  ),
                  const SizedBox(height: AuraSpace.md),
                  for (final preference in SupportPreference.values) ...[
                    _SupportOption(
                      preference: preference,
                      selected: _preference == preference,
                      onTap: () => setState(() => _preference = preference),
                    ),
                    if (preference != SupportPreference.values.last)
                      const SizedBox(height: AuraSpace.sm),
                  ],
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.lg),

            AuraButton(
              label: 'Publish',
              isLoading: _busy,
              onPressed: _canPublish ? _publish : null,
            ),
            const SizedBox(height: AuraSpace.md),
            Text(
              'Please do not include identifying details about yourself or others. '
              'Moderators review reports, and you can report or block at any time.',
              style: AuraText.tiny,
              textAlign: TextAlign.center,
            ),
          ],
        ],
      ),
    );
  }
}

class _RadioTile extends StatelessWidget {
  const _RadioTile({
    required this.selected,
    required this.title,
    required this.onTap,
  });

  final bool selected;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AuraRadius.md),
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: AuraSpace.lg,
          vertical: AuraSpace.md,
        ),
        decoration: BoxDecoration(
          color: selected ? AuraColors.lavenderSoft : AuraColors.card,
          borderRadius: BorderRadius.circular(AuraRadius.md),
          border: Border.all(
            color: selected ? AuraColors.lavender : AuraColors.border,
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                title,
                style: AuraText.label.copyWith(
                  color: selected
                      ? AuraColors.foreground
                      : AuraColors.mutedForeground,
                ),
              ),
            ),
            if (selected)
              const Icon(
                Icons.check_circle_rounded,
                size: 19,
                color: AuraColors.accentForeground,
              ),
          ],
        ),
      ),
    );
  }
}

class _SupportOption extends StatelessWidget {
  const _SupportOption({
    required this.preference,
    required this.selected,
    required this.onTap,
  });

  final SupportPreference preference;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AuraRadius.md),
      child: Container(
        padding: const EdgeInsets.all(AuraSpace.md),
        decoration: BoxDecoration(
          color: selected ? AuraColors.lavenderSoft : AuraColors.card,
          borderRadius: BorderRadius.circular(AuraRadius.md),
          border: Border.all(
            color: selected ? AuraColors.lavender : AuraColors.border,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    preference.label,
                    style: AuraText.small.copyWith(
                      color: AuraColors.mutedForeground,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(preference.hint, style: AuraText.tiny),
                ],
              ),
            ),
            if (selected)
              const Icon(
                Icons.check_circle_rounded,
                size: 20,
                color: AuraColors.accentForeground,
              ),
          ],
        ),
      ),
    );
  }
}
