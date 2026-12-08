import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// Upcoming workshops, with registration.
///
/// This existed on the website only, which meant a member who used the phone had
/// no way to see or join a session at all. The screen mirrors the web behaviour:
/// registered workshops can be left, full ones and Plus-only ones explain
/// themselves rather than presenting a button that cannot work.
class WorkshopsScreen extends ConsumerWidget {
  const WorkshopsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final workshops = ref.watch(workshopsProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Workshops')),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(workshopsProvider);
          await ref.read(workshopsProvider.future);
        },
        child: workshops.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: const [
              AuraSkeleton(height: 120),
              SizedBox(height: AuraSpace.md),
              AuraSkeleton(height: 120),
            ],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'Could not load workshops right now.',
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
                    title: 'No workshops scheduled',
                    description:
                        'Guided sessions appear here once they are announced. '
                        'They are open to everyone on AuraPlus.',
                    icon: Icons.event_outlined,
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
                for (final workshop in items) ...[
                  _WorkshopCard(workshop: workshop),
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

class _WorkshopCard extends ConsumerStatefulWidget {
  const _WorkshopCard({required this.workshop});

  final Workshop workshop;

  @override
  ConsumerState<_WorkshopCard> createState() => _WorkshopCardState();
}

class _WorkshopCardState extends ConsumerState<_WorkshopCard> {
  bool _busy = false;

  Future<void> _toggle() async {
    final api = ref.read(apiClientProvider);
    final workshop = widget.workshop;
    setState(() => _busy = true);
    try {
      if (workshop.isRegistered) {
        await api.leaveWorkshop(workshop.id);
      } else {
        await api.registerForWorkshop(workshop.id);
      }
      ref.invalidate(workshopsProvider);
      ref.invalidate(notificationsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            workshop.isRegistered
                ? 'You have left "${workshop.title}".'
                : 'You are registered for "${workshop.title}".',
          ),
        ),
      );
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
    final w = widget.workshop;
    final registered = w.isRegistered;
    final blocked = !registered && (w.isFull || w.plusOnly);

    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AuraBadge(
                DateFormat('EEE d MMM').format(w.startsAt.toLocal()),
                tone: AuraBadgeTone.lavender,
              ),
              if (w.plusOnly) ...[
                const SizedBox(width: AuraSpace.xs),
                const AuraBadge('Plus', tone: AuraBadgeTone.neutral),
              ],
              const Spacer(),
              if (registered)
                const AuraBadge('Registered', tone: AuraBadgeTone.success),
            ],
          ),
          const SizedBox(height: AuraSpace.sm),
          Text(w.title, style: AuraText.h3),
          const SizedBox(height: 2),
          Text(
            '${DateFormat('h:mm a').format(w.startsAt.toLocal())} · hosted by ${w.hostName}',
            style: AuraText.tiny,
          ),
          const SizedBox(height: AuraSpace.sm),
          Text(w.description, style: AuraText.small),
          const SizedBox(height: AuraSpace.md),
          Row(
            children: [
              Expanded(
                child: Text(
                  w.isFull
                      ? 'Full · ${w.capacity} attending'
                      : '${w.placesLeft} of ${w.capacity} places left',
                  style: AuraText.tiny,
                ),
              ),
              AuraButton(
                label: registered
                    ? 'Leave'
                    : w.isFull
                    ? 'Full'
                    : w.plusOnly
                    ? 'AuraPlus only'
                    : 'Register',
                expand: false,
                variant: registered
                    ? AuraButtonVariant.secondary
                    : AuraButtonVariant.primary,
                isLoading: _busy,
                onPressed: blocked ? null : _toggle,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
