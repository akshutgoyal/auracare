import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// AuraCheck: daily reflection with history and a self-reported trend.
///
/// Deliberately non-clinical. Nothing here is scored, and the trend is labelled
/// as the member's own observation rather than an assessment.
class CheckInScreen extends ConsumerStatefulWidget {
  const CheckInScreen({super.key});

  @override
  ConsumerState<CheckInScreen> createState() => _CheckInScreenState();
}

class _CheckInScreenState extends ConsumerState<CheckInScreen> {
  final _reflection = TextEditingController();
  int? _mood;
  int? _energy;
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _reflection.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_mood == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .createCheckIn(
            kind: 'daily',
            moodScore: _mood!,
            energyScore: _energy,
            reflection: _reflection.text,
          );
      _reflection.clear();
      _mood = null;
      _energy = null;
      ref.invalidate(checkInStatusProvider);
      ref.invalidate(checkInHistoryProvider);
      ref.invalidate(checkInTrendProvider);
      ref.invalidate(dashboardProvider);
      // No local "just saved" flag: the refreshed status is the single source of
      // truth. A sticky flag had survived tab switches for the whole session (the
      // screen lives in an IndexedStack), so after checking in once the form was
      // permanently replaced by "already checked in" — even on a later day when
      // the server reported dailyCompleted: false.
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = ref.watch(checkInStatusProvider);
    final trend = ref.watch(checkInTrendProvider);
    final history = ref.watch(checkInHistoryProvider);

    final completed = status.value?.dailyCompleted ?? false;

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('AuraCheck')),
      body: RefreshIndicator(
        color: AuraColors.accentForeground,
        onRefresh: () async {
          ref.invalidate(checkInStatusProvider);
          ref.invalidate(checkInTrendProvider);
          ref.invalidate(checkInHistoryProvider);
          await ref.read(checkInStatusProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            AuraSpace.lg,
            AuraSpace.sm,
            AuraSpace.lg,
            AuraSpace.xxxl,
          ),
          children: [
            Text(
              'A private reflection. Not a score, not a diagnosis — just your own record.',
              style: AuraText.small,
            ),
            const SizedBox(height: AuraSpace.lg),

            if (completed)
              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(
                          Icons.check_circle_rounded,
                          size: 20,
                          color: AuraColors.skyStrong,
                        ),
                        const SizedBox(width: AuraSpace.sm),
                        Expanded(
                          child: Text(
                            'You have checked in today',
                            style: AuraText.h3,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AuraSpace.sm),
                    Text(
                      'Nothing to maintain here. This is a place to notice how you '
                      'are, not a streak to protect.',
                      style: AuraText.small,
                    ),
                  ],
                ),
              )
            else
              AuraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (_error != null) ...[
                      AuraErrorBanner(_error!),
                      const SizedBox(height: AuraSpace.md),
                    ],
                    const AuraSectionTitle(
                      title: 'How are you feeling?',
                      subtitle: '1 is very low, 5 is very good.',
                    ),
                    const SizedBox(height: AuraSpace.md),
                    _ScalePicker(
                      value: _mood,
                      onChanged: (value) => setState(() => _mood = value),
                    ),
                    const SizedBox(height: AuraSpace.lg),
                    const AuraSectionTitle(
                      title: 'Energy today',
                      subtitle: 'Optional.',
                    ),
                    const SizedBox(height: AuraSpace.md),
                    _ScalePicker(
                      value: _energy,
                      allowClear: true,
                      onChanged: (value) => setState(() => _energy = value),
                    ),
                    const SizedBox(height: AuraSpace.lg),
                    AuraField(
                      label: 'Anything you want to note?',
                      hint: 'Private. Encrypted at rest.',
                      child: AuraInput(
                        controller: _reflection,
                        placeholder: 'One sentence is enough.',
                        maxLines: 4,
                        maxLength: 2000,
                        textCapitalization: TextCapitalization.sentences,
                      ),
                    ),
                    const SizedBox(height: AuraSpace.lg),
                    AuraButton(
                      label: 'Save check-in',
                      isLoading: _busy,
                      onPressed: _mood == null ? null : _save,
                    ),
                  ],
                ),
              ),
            const SizedBox(height: AuraSpace.md),

            // Trend
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(
                    title: 'Your reflection trend',
                    subtitle: 'Self-reported values from recent check-ins.',
                  ),
                  const SizedBox(height: AuraSpace.lg),
                  trend.when(
                    loading: () => const AuraSkeleton(height: 90),
                    error: (_, _) => Text(
                      'Your chart is unavailable right now.',
                      style: AuraText.small,
                    ),
                    data: (data) {
                      final points = data.points.length > 14
                          ? data.points.sublist(data.points.length - 14)
                          : data.points;
                      if (points.length < 2) {
                        return Text(
                          'Your chart appears after a few check-ins.',
                          style: AuraText.small,
                        );
                      }
                      return SizedBox(
                        height: 96,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            for (final point in points)
                              Expanded(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 2,
                                  ),
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.end,
                                    children: [
                                      Container(
                                        height:
                                            ((point.mood ?? 0) / 5) * 84 + 6,
                                        decoration: BoxDecoration(
                                          color: AuraColors.lavender,
                                          borderRadius:
                                              const BorderRadius.vertical(
                                                top: Radius.circular(4),
                                              ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                          ],
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: AuraSpace.md),
                  Text(
                    trend.value?.disclaimer ??
                        'These are your own self-reported reflections. They are not a '
                            'medical assessment or diagnosis.',
                    style: AuraText.tiny,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AuraSpace.md),

            // History
            AuraCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const AuraSectionTitle(title: 'Recent check-ins'),
                  const SizedBox(height: AuraSpace.md),
                  history.when(
                    loading: () => const AuraSkeleton(height: 70),
                    error: (_, _) => Text(
                      'History is unavailable right now.',
                      style: AuraText.small,
                    ),
                    data: (items) {
                      if (items.isEmpty) {
                        return Text('No check-ins yet.', style: AuraText.small);
                      }
                      return Column(
                        children: [
                          for (final entry in items.take(8))
                            Padding(
                              padding: const EdgeInsets.only(
                                bottom: AuraSpace.sm,
                              ),
                              child: Row(
                                children: [
                                  AuraBadge('Mood ${entry.moodScore}'),
                                  const SizedBox(width: AuraSpace.sm),
                                  Text(
                                    DateFormat('d MMM').format(entry.createdAt),
                                    style: AuraText.tiny,
                                  ),
                                  const SizedBox(width: AuraSpace.sm),
                                  if (entry.reflection != null)
                                    Expanded(
                                      child: Text(
                                        entry.reflection!,
                                        style: AuraText.tiny,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                        ],
                      );
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ScalePicker extends StatelessWidget {
  const _ScalePicker({
    required this.value,
    required this.onChanged,
    this.allowClear = false,
  });

  final int? value;
  final ValueChanged<int?> onChanged;
  final bool allowClear;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var n = 1; n <= 5; n++) ...[
          Expanded(
            child: InkWell(
              onTap: () => onChanged(allowClear && value == n ? null : n),
              borderRadius: BorderRadius.circular(AuraRadius.md),
              child: Container(
                height: 46,
                decoration: BoxDecoration(
                  color: value == n
                      ? AuraColors.accentForeground
                      : AuraColors.card,
                  borderRadius: BorderRadius.circular(AuraRadius.md),
                  border: Border.all(
                    color: value == n
                        ? AuraColors.accentForeground
                        : AuraColors.border,
                  ),
                ),
                alignment: Alignment.center,
                child: Text(
                  '$n',
                  style: TextStyle(
                    fontFamily: 'Manrope',
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    color: value == n
                        ? Colors.white
                        : AuraColors.mutedForeground,
                  ),
                ),
              ),
            ),
          ),
          if (n != 5) const SizedBox(width: AuraSpace.sm),
        ],
      ],
    );
  }
}
