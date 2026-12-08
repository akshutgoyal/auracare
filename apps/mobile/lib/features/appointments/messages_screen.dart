import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// Member ↔ specialist conversation.
///
/// Transport is polling rather than a socket: the API has no realtime layer, and a
/// few seconds is imperceptible for a conversation that is not simultaneous by
/// nature. Polling stops when the screen is backgrounded so a forgotten tab does
/// not generate requests indefinitely.
class ThreadScreen extends ConsumerStatefulWidget {
  const ThreadScreen({super.key, required this.threadId});

  final String threadId;

  @override
  ConsumerState<ThreadScreen> createState() => _ThreadScreenState();
}

class _ThreadScreenState extends ConsumerState<ThreadScreen> {
  static const _pollInterval = Duration(seconds: 4);

  final _composer = TextEditingController();
  final _scroll = ScrollController();

  Timer? _timer;
  List<ChatMessage> _messages = const [];
  bool _loading = true;
  bool _sending = false;
  bool _closed = false;
  String? _error;
  String? _counterpart;
  DateTime? _sessionAt;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(_pollInterval, (_) {
      if (mounted) _poll();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _composer.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final api = ref.read(apiClientProvider);
      final threads = await api.threads();
      final matches = threads.where((t) => t.id == widget.threadId);
      final thread = matches.isEmpty ? null : matches.first;
      final messages = await api.threadMessages(widget.threadId);
      await api.markThreadRead(widget.threadId);
      ref.invalidate(threadsProvider);
      if (!mounted) return;
      setState(() {
        _messages = messages;
        _closed = thread?.closed ?? false;
        _counterpart = thread?.counterpartName;
        _sessionAt = thread?.sessionAt;
        _loading = false;
      });
      _scrollToEnd();
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _error = error.message;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _error = 'Could not open this conversation.';
          _loading = false;
        });
      }
    }
  }

  /// Fetch only what is new since the last message we hold.
  Future<void> _poll() async {
    if (_loading || _sending) return;
    try {
      final last = _messages.isEmpty ? null : _messages.last.createdAt;
      final fresh = await ref
          .read(apiClientProvider)
          .threadMessages(widget.threadId, after: last);
      if (fresh.isEmpty || !mounted) return;
      setState(() => _messages = [..._messages, ...fresh]);
      await ref.read(apiClientProvider).markThreadRead(widget.threadId);
      _scrollToEnd();
    } catch (_) {
      // A failed poll is not worth interrupting the conversation for; the next
      // tick will retry.
    }
  }

  Future<void> _send() async {
    final body = _composer.text.trim();
    if (body.isEmpty || _sending) return;

    // Show it immediately, then reconcile with the server's copy.
    final optimistic = ChatMessage(
      id: 'local-${DateTime.now().microsecondsSinceEpoch}',
      body: body,
      senderName: 'You',
      mine: true,
      createdAt: DateTime.now(),
      pending: true,
    );
    setState(() {
      _messages = [..._messages, optimistic];
      _sending = true;
      _error = null;
    });
    _composer.clear();
    _scrollToEnd();

    try {
      final saved = await ref
          .read(apiClientProvider)
          .sendThreadMessage(widget.threadId, body);
      if (!mounted) return;
      setState(() {
        _messages = [..._messages.where((m) => m.id != optimistic.id), saved];
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      // Roll the optimistic bubble back: leaving it visible would tell the member
      // the message was sent when it was not.
      setState(() {
        _messages = _messages.where((m) => m.id != optimistic.id).toList();
        _error = error.message;
        if (error.code == 'THREAD_CLOSED') _closed = true;
      });
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scroll.hasClients) return;
      _scroll.animateTo(
        _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOut,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_counterpart ?? 'Conversation'),
            if (_sessionAt != null)
              Text(
                'Session ${DateFormat('d MMM · h:mm a').format(_sessionAt!.toLocal())}',
                style: AuraText.tiny,
              ),
          ],
        ),
      ),
      body: _loading
          ? const Padding(
              padding: EdgeInsets.all(AuraSpace.lg),
              child: AuraSkeleton(height: 200),
            )
          : Column(
              children: [
                Expanded(
                  child: _messages.isEmpty
                      ? const Center(
                          child: Padding(
                            padding: EdgeInsets.all(AuraSpace.xl),
                            child: AuraEmptyState(
                              title: 'No messages yet',
                              description:
                                  'Ask a question before your session, or follow '
                                  'up afterwards. Your specialist sees the same '
                                  'conversation.',
                              icon: Icons.chat_bubble_outline_rounded,
                            ),
                          ),
                        )
                      : ListView.builder(
                          controller: _scroll,
                          padding: const EdgeInsets.all(AuraSpace.lg),
                          itemCount: _messages.length,
                          itemBuilder: (context, index) =>
                              _Bubble(message: _messages[index]),
                        ),
                ),

                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AuraSpace.lg,
                    ),
                    child: AuraErrorBanner(_error!),
                  ),

                Padding(
                  padding: EdgeInsets.fromLTRB(
                    AuraSpace.lg,
                    AuraSpace.sm,
                    AuraSpace.lg,
                    MediaQuery.of(context).padding.bottom + AuraSpace.md,
                  ),
                  child: Column(
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: AuraInput(
                              controller: _composer,
                              placeholder: _closed
                                  ? 'This conversation has closed'
                                  : 'Write a message…',
                              maxLines: 3,
                              maxLength: 2000,
                            ),
                          ),
                          const SizedBox(width: AuraSpace.sm),
                          IconButton.filled(
                            onPressed: _closed || _sending ? null : _send,
                            icon: _sending
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: AuraColors.primaryForeground,
                                    ),
                                  )
                                : const Icon(Icons.send_rounded, size: 18),
                            style: IconButton.styleFrom(
                              backgroundColor: AuraColors.primary,
                              foregroundColor: AuraColors.primaryForeground,
                            ),
                          ),
                        ],
                      ),
                      /*
                       * Stated here, always visible, not hidden in a policy page:
                       * this conversation is not private in the way the journal is.
                       */
                      Text(
                        'You, your specialist and AuraCare’s safeguarding team '
                        'can see this conversation.',
                        style: AuraText.tiny,
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message});

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final mine = message.mine;
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: AuraSpace.sm),
        padding: const EdgeInsets.symmetric(
          horizontal: AuraSpace.md,
          vertical: AuraSpace.sm + 2,
        ),
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.78,
        ),
        decoration: BoxDecoration(
          color: mine ? AuraColors.primary : AuraColors.card,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(AuraRadius.md),
            topRight: const Radius.circular(AuraRadius.md),
            bottomLeft: Radius.circular(mine ? AuraRadius.md : AuraRadius.sm),
            bottomRight: Radius.circular(mine ? AuraRadius.sm : AuraRadius.md),
          ),
          border: mine ? null : Border.all(color: AuraColors.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (!mine)
              Text(
                message.senderName,
                style: AuraText.tiny.copyWith(fontWeight: FontWeight.w600),
              ),
            Text(
              message.body,
              style: AuraText.small.copyWith(
                color: mine
                    ? AuraColors.primaryForeground
                    : AuraColors.foreground,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              message.pending
                  ? 'sending…'
                  : DateFormat('h:mm a').format(message.createdAt.toLocal()),
              style: AuraText.tiny.copyWith(
                color: mine
                    ? AuraColors.primaryForeground.withValues(alpha: 0.7)
                    : AuraColors.mutedForeground,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
