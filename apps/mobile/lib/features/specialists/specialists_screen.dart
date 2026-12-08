import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import 'specialist_detail_screen.dart';

/// Specialist directory.
///
/// The website has had this for a while; the app showed only a three-line teaser
/// inside the profile tab. Members browse on their phones, so the directory needs
/// to exist here properly rather than pointing at the web.
class SpecialistsScreen extends ConsumerWidget {
  const SpecialistsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final directory = ref.watch(specialistsProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Specialists')),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(specialistsProvider);
          await ref.read(specialistsProvider.future);
        },
        child: directory.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: const [
              AuraSkeleton(height: 90),
              SizedBox(height: AuraSpace.md),
              AuraSkeleton(height: 90),
            ],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'Could not load specialists right now.',
              ),
            ],
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return ListView(
                padding: const EdgeInsets.all(AuraSpace.lg),
                children: const [
                  SizedBox(height: AuraSpace.xxl),
                  AuraEmptyState(
                    title: 'No specialists yet',
                    description: 'Profiles appear here once a professional completes credential verification.',
                  ),
                ],
              );
            }

            return ListView(
              padding: const EdgeInsets.fromLTRB(
                AuraSpace.lg,
                AuraSpace.lg,
                AuraSpace.lg,
                AuraSpace.xxxl,
              ),
              children: [
                AuraNotice(
                  tone: data.bookingsEnabled
                      ? AuraNoticeTone.success
                      : AuraNoticeTone.warning,
                  icon: data.bookingsEnabled
                      ? Icons.event_available_outlined
                      : Icons.schedule_outlined,
                  message: data.bookingNotice,
                ),
                const SizedBox(height: AuraSpace.lg),
                for (final specialist in data.items) ...[
                  _SpecialistCard(specialist: specialist),
                  const SizedBox(height: AuraSpace.md),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class _SpecialistCard extends StatelessWidget {
  const _SpecialistCard({required this.specialist});

  final SpecialistSummary specialist;

  @override
  Widget build(BuildContext context) {
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AuraAvatar(name: specialist.displayName, size: 44),
              const SizedBox(width: AuraSpace.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      specialist.displayName,
                      style: AuraText.h3,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      specialist.headline,
                      style: AuraText.tiny,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              AuraBadge(
                specialist.isDemo
                    ? 'Demo'
                    : specialist.status == 'verified'
                    ? 'Verified'
                    : 'Review',
                tone: specialist.isDemo
                    ? AuraBadgeTone.warning
                    : specialist.status == 'verified'
                    ? AuraBadgeTone.success
                    : AuraBadgeTone.neutral,
              ),
            ],
          ),
          if (specialist.expertise.isNotEmpty) ...[
            const SizedBox(height: AuraSpace.md),
            Wrap(
              spacing: AuraSpace.xs,
              runSpacing: AuraSpace.xs,
              children: [
                for (final area in specialist.expertise.take(4))
                  AuraBadge(area, tone: AuraBadgeTone.lavender),
              ],
            ),
          ],
          const SizedBox(height: AuraSpace.md),
          Row(
            children: [
              Expanded(
                child: Text(
                  specialist.sessionFeeInr != null
                      ? '₹${specialist.sessionFeeInr} per session'
                      : 'Fee not published',
                  style: AuraText.small,
                ),
              ),
              AuraButton(
                label: 'View',
                expand: false,
                variant: AuraButtonVariant.secondary,
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) =>
                        SpecialistDetailScreen(specialistId: specialist.id),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
