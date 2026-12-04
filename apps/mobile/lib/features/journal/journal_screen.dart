import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// Private journal.
///
/// Entries are encrypted server-side and readable only by the owner. The UI says
/// so plainly because that privacy guarantee is a core product promise.
class JournalScreen extends ConsumerStatefulWidget {
  const JournalScreen({super.key});

  @override
  ConsumerState<JournalScreen> createState() => _JournalScreenState();
}

class _JournalScreenState extends ConsumerState<JournalScreen> {
  final _title = TextEditingController();
  final _body = TextEditingController();
  int? _mood;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _body.addListener(_refresh);
  }

  void _refresh() => setState(() {});

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .createJournal(title: _title.text, body: _body.text, mood: _mood);
      _title.clear();
      _body.clear();
      _mood = null;
      ref.invalidate(journalProvider);
      if (mounted) {
        FocusScope.of(context).unfocus();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Saved to your private journal.')),
        );
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete(JournalEntry entry) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AuraColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AuraRadius.lg),
        ),
        title: const Text(
          'Delete this entry?',
          style: TextStyle(fontFamily: 'Manrope', fontWeight: FontWeight.w600),
        ),
        content: const Text(
          'It will be removed immediately and permanently erased by our retention process.',
          style: TextStyle(fontFamily: 'Manrope', fontSize: 13, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Keep it'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text(
              'Delete',
              style: TextStyle(color: AuraColors.destructive),
            ),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    try {
      await ref.read(apiClientProvider).deleteJournal(entry.id);
      ref.invalidate(journalProvider);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final journal = ref.watch(journalProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Journal')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AuraSpace.lg,
          AuraSpace.sm,
          AuraSpace.lg,
          AuraSpace.xxxl,
        ),
        children: [
          Row(
            children: [
              const Icon(
                Icons.lock_outline,
                size: 15,
                color: AuraColors.accentForeground,
              ),
              const SizedBox(width: 5),
              Text(
                'Encrypted · only you can read this',
                style: AuraText.tiny.copyWith(
                  color: AuraColors.accentForeground,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: AuraSpace.sm),
          Text(
            'Not visible to moderators, administrators, or anyone else. Never used '
            'for engagement or advertising.',
            style: AuraText.small,
          ),
          const SizedBox(height: AuraSpace.lg),

          if (_error != null) ...[
            AuraErrorBanner(_error!),
            const SizedBox(height: AuraSpace.md),
          ],

          AuraCard(
            child: Column(
              children: [
                AuraField(
                  label: 'Title (optional)',
                  child: AuraInput(
                    controller: _title,
                    placeholder: 'A name for today',
                    maxLength: 120,
                    textCapitalization: TextCapitalization.sentences,
                  ),
                ),
                const SizedBox(height: AuraSpace.lg),
                AuraField(
                  label: 'Entry',
                  required: true,
                  child: AuraInput(
                    controller: _body,
                    placeholder: 'What is on your mind?',
                    maxLines: 8,
                    maxLength: 10000,
                    textCapitalization: TextCapitalization.sentences,
                  ),
                ),
                const SizedBox(height: AuraSpace.lg),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text('Mood (optional)', style: AuraText.label),
                ),
                const SizedBox(height: AuraSpace.sm),
                Row(
                  children: [
                    for (var n = 1; n <= 5; n++) ...[
                      InkWell(
                        onTap: () =>
                            setState(() => _mood = _mood == n ? null : n),
                        borderRadius: BorderRadius.circular(AuraRadius.pill),
                        child: Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: _mood == n
                                ? AuraColors.accentForeground
                                : AuraColors.card,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: _mood == n
                                  ? AuraColors.accentForeground
                                  : AuraColors.border,
                            ),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            '$n',
                            style: TextStyle(
                              fontFamily: 'Manrope',
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: _mood == n
                                  ? Colors.white
                                  : AuraColors.mutedForeground,
                            ),
                          ),
                        ),
                      ),
                      if (n != 5) const SizedBox(width: AuraSpace.sm),
                    ],
                  ],
                ),
                const SizedBox(height: AuraSpace.lg),
                AuraButton(
                  label: 'Save entry',
                  isLoading: _busy,
                  onPressed: _body.text.trim().isEmpty ? null : _save,
                ),
              ],
            ),
          ),
          const SizedBox(height: AuraSpace.xl),

          Text('History', style: AuraText.h3),
          const SizedBox(height: AuraSpace.md),

          journal.when(
            loading: () => const Column(
              children: [
                AuraSkeleton(height: 100),
                SizedBox(height: AuraSpace.md),
                AuraSkeleton(height: 100),
              ],
            ),
            error: (_, _) => const AuraErrorBanner(
              'Your journal could not be loaded right now.',
            ),
            data: (entries) {
              if (entries.isEmpty) {
                return const AuraEmptyState(
                  icon: Icons.menu_book_outlined,
                  title: 'Nothing written yet',
                  description: 'Your journal is entirely private. Start whenever you want to.',
                );
              }
              return Column(
                children: [
                  for (final entry in entries) ...[
                    AuraCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  entry.title ?? 'Untitled entry',
                                  style: AuraText.h3,
                                ),
                              ),
                              if (entry.mood != null) ...[
                                AuraBadge(
                                  'Mood ${entry.mood}',
                                  tone: AuraBadgeTone.neutral,
                                ),
                                const SizedBox(width: AuraSpace.sm),
                              ],
                              InkWell(
                                onTap: () => _delete(entry),
                                borderRadius: BorderRadius.circular(
                                  AuraRadius.sm,
                                ),
                                child: const Padding(
                                  padding: EdgeInsets.all(4),
                                  child: Icon(
                                    Icons.delete_outline,
                                    size: 17,
                                    color: AuraColors.destructive,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            DateFormat('EEEE d MMM · HH:mm')
                                .format(entry.createdAt),
                            style: AuraText.tiny,
                          ),
                          const SizedBox(height: AuraSpace.sm),
                          Text(
                            entry.body,
                            style: AuraText.small.copyWith(
                              color: AuraColors.mutedForeground,
                              height: 1.6,
                            ),
                            maxLines: 8,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: AuraSpace.md),
                  ],
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
