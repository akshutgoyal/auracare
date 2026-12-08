import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';
import '../specialists/specialists_screen.dart';
import 'messages_screen.dart';
import 'threads_screen.dart';

/// The member's sessions, with the two actions that make a booking useful:
/// join the meeting, and talk to the specialist.
///
/// Before this screen existed the app showed appointments as inert rows of text,
/// so a member could book on the website and then have no way to attend from
/// their phone.
class AppointmentsScreen extends ConsumerWidget {
  const AppointmentsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final appointments = ref.watch(appointmentsProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Your sessions')),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(appointmentsProvider);
          await ref.read(appointmentsProvider.future);
        },
        child: appointments.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: const [
              AuraSkeleton(height: 100),
              SizedBox(height: AuraSpace.md),
              AuraSkeleton(height: 100),
            ],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(AuraSpace.lg),
            children: [
              AuraErrorBanner(
                error is ApiException
                    ? error.message
                    : 'Could not load your sessions.',
              ),
            ],
          ),
          data: (items) {
            final upcoming = items
                .where((a) => ['requested', 'confirmed'].contains(a.status))
                .toList(growable: false);
            final past = items
                .where((a) => !['requested', 'confirmed'].contains(a.status))
                .toList(growable: false);

            return ListView(
              padding: const EdgeInsets.fromLTRB(
                AuraSpace.lg,
                AuraSpace.lg,
                AuraSpace.lg,
                AuraSpace.xxxl,
              ),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: AuraButton(
                        label: 'Find a specialist',
                        icon: Icons.search_rounded,
                        variant: AuraButtonVariant.secondary,
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => const SpecialistsScreen(),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: AuraSpace.sm),
                    Expanded(
                      child: AuraButton(
                        label: 'Messages',
                        icon: Icons.chat_bubble_outline_rounded,
                        variant: AuraButtonVariant.secondary,
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => const ThreadsScreen(),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AuraSpace.lg),

                AuraSectionTitle(title: 'Upcoming'),
                const SizedBox(height: AuraSpace.sm),
                if (upcoming.isEmpty)
                  Text(
                    'No upcoming sessions. Specialist booking is included in '
                    'your free sessions to start with.',
                    style: AuraText.small,
                  ),
                for (final appointment in upcoming) ...[
                  _AppointmentCard(appointment: appointment),
                  const SizedBox(height: AuraSpace.sm),
                ],

                if (past.isNotEmpty) ...[
                  const SizedBox(height: AuraSpace.lg),
                  AuraSectionTitle(title: 'Previous'),
                  const SizedBox(height: AuraSpace.sm),
                  for (final appointment in past) ...[
                    _AppointmentCard(appointment: appointment, muted: true),
                    const SizedBox(height: AuraSpace.sm),
                  ],
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class _AppointmentCard extends ConsumerStatefulWidget {
  const _AppointmentCard({required this.appointment, this.muted = false});

  final Appointment appointment;
  final bool muted;

  @override
  ConsumerState<_AppointmentCard> createState() => _AppointmentCardState();
}

class _AppointmentCardState extends ConsumerState<_AppointmentCard> {
  bool _opening = false;
  bool _cancelling = false;

  /// Cancelling frees the slot and returns a consumed free session, so it needs a
  /// confirmation step rather than a single mis-tap.
  Future<void> _confirmCancel() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cancel this session?'),
        content: Text(
          'Your ${DateFormat('d MMM').format(widget.appointment.startsAt.toLocal())} '
          'session with ${widget.appointment.specialistName} will be cancelled '
          'and the time released.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Keep it'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Cancel session'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _cancelling = true);
    try {
      await ref
          .read(apiClientProvider)
          .cancelAppointment(widget.appointment.id);
      ref.invalidate(appointmentsProvider);
      ref.invalidate(threadsProvider);
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _cancelling = false);
    }
  }

  Future<void> _openMessages() async {
    setState(() => _opening = true);
    try {
      // Opening is idempotent server-side, so this is safe to call whether or not
      // a thread already exists.
      final thread = await ref
          .read(apiClientProvider)
          .openThread(widget.appointment.id);
      ref.invalidate(appointmentsProvider);
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ThreadScreen(threadId: thread.id),
        ),
      );
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final a = widget.appointment;

    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AuraBadge(_statusLabel(a.status), tone: _statusTone(a.status)),
              if (a.isFreeSession) ...[
                const SizedBox(width: AuraSpace.xs),
                const AuraBadge('Free', tone: AuraBadgeTone.lavender),
              ],
              const Spacer(),
              Text(a.mode, style: AuraText.tiny),
            ],
          ),
          const SizedBox(height: AuraSpace.sm),
          Text(a.specialistName, style: AuraText.h3),
          Text(
            DateFormat('EEE d MMM · h:mm a').format(a.startsAt.toLocal()),
            style: AuraText.small,
          ),
          if (a.notes != null && a.notes!.isNotEmpty) ...[
            const SizedBox(height: AuraSpace.xs),
            Text(
              '“${a.notes}”',
              style: AuraText.tiny.copyWith(fontStyle: FontStyle.italic),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
          if (a.isActive) ...[
            const SizedBox(height: AuraSpace.md),
            Row(
              children: [
                if (a.meetingUrl != null)
                  Expanded(
                    child: AuraButton(
                      label: 'Join session',
                      icon: Icons.videocam_outlined,
                      onPressed: () {
                        // The URL is published by the specialist; the app cannot
                        // launch an arbitrary external app without a plugin, so the
                        // link is shown for copying rather than silently failing.
                        showDialog<void>(
                          context: context,
                          builder: (context) => AlertDialog(
                            title: const Text('Session link'),
                            content: SelectableText(a.meetingUrl!),
                            actions: [
                              TextButton(
                                onPressed: () => Navigator.of(context).pop(),
                                child: const Text('Close'),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                if (a.meetingUrl != null) const SizedBox(width: AuraSpace.sm),
                Expanded(
                  child: AuraButton(
                    label: a.threadId == null ? 'Message' : 'Messages',
                    icon: Icons.chat_bubble_outline_rounded,
                    variant: AuraButtonVariant.secondary,
                    isLoading: _opening,
                    onPressed: _openMessages,
                  ),
                ),
              ],
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: _cancelling ? null : _confirmCancel,
                child: Text(
                  _cancelling ? 'Cancelling…' : 'Cancel session',
                  style: AuraText.tiny.copyWith(color: AuraColors.destructive),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  static String _statusLabel(String status) => switch (status) {
    'requested' => 'Requested',
    'confirmed' => 'Confirmed',
    'completed' => 'Completed',
    'cancelled_by_user' => 'Cancelled',
    'cancelled_by_specialist' => 'Cancelled',
    'no_show' => 'Missed',
    _ => status,
  };

  static AuraBadgeTone _statusTone(String status) => switch (status) {
    'requested' => AuraBadgeTone.warning,
    'confirmed' => AuraBadgeTone.success,
    'completed' => AuraBadgeTone.neutral,
    'cancelled_by_user' || 'cancelled_by_specialist' => AuraBadgeTone.danger,
    _ => AuraBadgeTone.neutral,
  };
}
