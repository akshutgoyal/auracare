import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// A specialist's profile with booking.
///
/// The website's booking panel is the reference: pick a slot, optionally leave a
/// note, request the session. The one thing that differs here is that the free
/// allowance is visible up front, because "Free — then ₹1,500" is the whole reason
/// a member opens this screen.
class SpecialistDetailScreen extends ConsumerStatefulWidget {
  const SpecialistDetailScreen({super.key, required this.specialistId});

  final String specialistId;

  @override
  ConsumerState<SpecialistDetailScreen> createState() =>
      _SpecialistDetailScreenState();
}

class _SpecialistDetailScreenState
    extends ConsumerState<SpecialistDetailScreen> {
  String? _selectedSlot;
  final _notes = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  Future<void> _book(SpecialistDetail specialist) async {
    if (_selectedSlot == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .bookAppointment(
            specialistId: specialist.id,
            availabilityId: _selectedSlot!,
            notes: _notes.text,
          );
      ref.invalidate(appointmentsProvider);
      ref.invalidate(specialistProvider(widget.specialistId));
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Request sent. You will be notified when it is confirmed.',
          ),
        ),
      );
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'That booking did not go through.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(specialistProvider(widget.specialistId));

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Specialist')),
      body: detail.when(
        loading: () => const Padding(
          padding: EdgeInsets.all(AuraSpace.lg),
          child: AuraSkeleton(height: 240),
        ),
        error: (error, _) => Padding(
          padding: const EdgeInsets.all(AuraSpace.lg),
          child: AuraErrorBanner(
            error is ApiException
                ? error.message
                : 'Could not load this profile.',
          ),
        ),
        data: (specialist) {
          final free = specialist.freeSessionsRemaining ?? 0;
          final openSlots = specialist.availability
              .where((slot) => !slot.isBooked)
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
                  AuraAvatar(name: specialist.displayName, size: 56),
                  const SizedBox(width: AuraSpace.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(specialist.displayName, style: AuraText.h2),
                        Text(specialist.headline, style: AuraText.small),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AuraSpace.md),
              Row(
                children: [
                  AuraBadge(
                    specialist.isDemo
                        ? 'Demonstration profile'
                        : 'Credentials verified',
                    tone: specialist.isDemo
                        ? AuraBadgeTone.warning
                        : AuraBadgeTone.success,
                  ),
                  if (specialist.yearsExperience != null) ...[
                    const SizedBox(width: AuraSpace.sm),
                    AuraBadge(
                      '${specialist.yearsExperience} yrs',
                      tone: AuraBadgeTone.neutral,
                    ),
                  ],
                ],
              ),
              const SizedBox(height: AuraSpace.lg),

              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const AuraSectionTitle(title: 'About'),
                    const SizedBox(height: AuraSpace.sm),
                    Text(specialist.bio, style: AuraText.small),
                    if (specialist.expertise.isNotEmpty) ...[
                      const SizedBox(height: AuraSpace.md),
                      Wrap(
                        spacing: AuraSpace.xs,
                        runSpacing: AuraSpace.xs,
                        children: [
                          for (final area in specialist.expertise)
                            AuraBadge(area, tone: AuraBadgeTone.lavender),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: AuraSpace.md),

              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Pricing leads, because it is the decision the member is making.
                    Text(
                      free > 0 ? 'Free' : 'Session fee',
                      style: AuraText.tiny,
                    ),
                    Row(
                      children: [
                        Text(
                          free > 0
                              ? '${free == 1 ? "1 free session" : "$free free sessions"} left'
                              : specialist.sessionFeeInr != null
                              ? '₹${specialist.sessionFeeInr}'
                              : 'Not published',
                          style: AuraText.h3,
                        ),
                      ],
                    ),
                    if (free > 0 && specialist.sessionFeeInr != null)
                      Text(
                        'Then ₹${specialist.sessionFeeInr} per session',
                        style: AuraText.tiny,
                      ),
                    const SizedBox(height: AuraSpace.md),
                    const Divider(height: 1),
                    const SizedBox(height: AuraSpace.md),

                    if (specialist.isDemo)
                      Text(
                        'This is a demonstration profile and cannot be booked.',
                        style: AuraText.small,
                      )
                    else if (!specialist.bookingsEnabled || openSlots.isEmpty)
                      Text(
                        'No open times right now. This specialist publishes '
                        'availability from their profile, so check back shortly.',
                        style: AuraText.small,
                      )
                    else ...[
                      const AuraSectionTitle(title: 'Choose a time'),
                      const SizedBox(height: AuraSpace.sm),
                      for (final slot in openSlots) ...[
                        _SlotTile(
                          slot: slot,
                          selected: _selectedSlot == slot.id,
                          onTap: () => setState(
                            () => _selectedSlot = _selectedSlot == slot.id
                                ? null
                                : slot.id,
                          ),
                        ),
                        const SizedBox(height: AuraSpace.xs),
                      ],
                      if (_selectedSlot != null) ...[
                        const SizedBox(height: AuraSpace.md),
                        AuraField(
                          label: 'Anything they should know? (optional)',
                          child: AuraInput(
                            controller: _notes,
                            placeholder: 'You can keep this brief.',
                            maxLines: 3,
                            maxLength: 1000,
                          ),
                        ),
                      ],
                      if (_error != null) ...[
                        const SizedBox(height: AuraSpace.md),
                        AuraErrorBanner(_error!),
                      ],
                      const SizedBox(height: AuraSpace.md),
                      AuraButton(
                        label: _selectedSlot == null
                            ? 'Select a time'
                            : free > 0
                            ? 'Book free session'
                            : 'Request session',
                        isLoading: _busy,
                        onPressed: _selectedSlot == null
                            ? null
                            : () => _book(specialist),
                      ),
                      const SizedBox(height: AuraSpace.sm),
                      Text(
                        'You can message your specialist before and after the '
                        'session, and cancel free of charge.',
                        style: AuraText.tiny,
                        textAlign: TextAlign.center,
                      ),
                    ],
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

class _SlotTile extends StatelessWidget {
  const _SlotTile({
    required this.slot,
    required this.selected,
    required this.onTap,
  });

  final AvailabilitySlot slot;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AuraRadius.sm),
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: AuraSpace.md,
          vertical: AuraSpace.sm + 2,
        ),
        decoration: BoxDecoration(
          color: selected ? AuraColors.lavenderSoft : AuraColors.card,
          borderRadius: BorderRadius.circular(AuraRadius.sm),
          border: Border.all(
            color: selected ? AuraColors.primary : AuraColors.border,
          ),
        ),
        child: Row(
          children: [
            Icon(
              selected
                  ? Icons.check_circle_rounded
                  : Icons.calendar_today_outlined,
              size: 16,
              color: selected ? AuraColors.primary : AuraColors.mutedForeground,
            ),
            const SizedBox(width: AuraSpace.sm),
            Expanded(
              child: Text(
                _formatSlot(slot.startsAt),
                style: AuraText.small.copyWith(
                  color: AuraColors.foreground,
                  fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                ),
              ),
            ),
            Text(slot.mode, style: AuraText.tiny),
          ],
        ),
      ),
    );
  }

  static String _formatSlot(DateTime at) =>
      DateFormat('d MMM · h:mm a').format(at.toLocal());
}
