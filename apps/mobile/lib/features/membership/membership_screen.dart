import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/theme.dart';
import '../../widgets/aura_widgets.dart';

/// AuraPlus membership, with the two actions the website offers: stop the
/// renewal, and resume it.
///
/// There is deliberately no upgrade button. Payments are not connected, and the
/// website says so plainly rather than linking to a checkout that does not exist;
/// showing a disabled "Upgrade" here would imply a purchase path the product
/// cannot honour.
class MembershipScreen extends ConsumerStatefulWidget {
  const MembershipScreen({super.key});

  @override
  ConsumerState<MembershipScreen> createState() => _MembershipScreenState();
}

class _MembershipScreenState extends ConsumerState<MembershipScreen> {
  bool _busy = false;

  Future<void> _act({required bool cancel}) async {
    final api = ref.read(apiClientProvider);
    setState(() => _busy = true);
    try {
      final result = cancel
          ? await api.cancelMembership()
          : await api.resumeMembership();
      ref.invalidate(membershipProvider);
      ref.invalidate(profileProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(result.message)));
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
    final membership = ref.watch(membershipProvider);

    return Scaffold(
      backgroundColor: AuraColors.background,
      appBar: AppBar(title: const Text('Membership')),
      body: membership.when(
        loading: () => const Padding(
          padding: EdgeInsets.all(AuraSpace.lg),
          child: AuraSkeleton(height: 200),
        ),
        error: (error, _) => Padding(
          padding: const EdgeInsets.all(AuraSpace.lg),
          child: AuraErrorBanner(
            error is ApiException
                ? error.message
                : 'Could not load your membership.',
          ),
        ),
        data: (data) {
          final isPlus = data.tier == 'plus';
          final endsOn = data.currentPeriodEnd == null
              ? null
              : DateTime.tryParse(data.currentPeriodEnd!)?.toLocal();

          return ListView(
            padding: const EdgeInsets.fromLTRB(
              AuraSpace.lg,
              AuraSpace.lg,
              AuraSpace.lg,
              AuraSpace.xxxl,
            ),
            children: [
              AuraCard(
                color: isPlus ? AuraColors.lavenderSoft : AuraColors.card,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            isPlus ? 'AuraCare Plus' : 'AuraCare Free',
                            style: AuraText.h2,
                          ),
                        ),
                        AuraBadge(
                          isPlus ? 'Plus' : 'Free',
                          tone: isPlus
                              ? AuraBadgeTone.lavender
                              : AuraBadgeTone.neutral,
                        ),
                      ],
                    ),
                    const SizedBox(height: AuraSpace.xs),
                    Text(
                      isPlus
                          ? 'Workshops, guided activities and specialist access included.'
                          : 'All essential safety features are included, permanently.',
                      style: AuraText.small,
                    ),
                    if (endsOn != null) ...[
                      const SizedBox(height: AuraSpace.sm),
                      Text(
                        data.cancelAtPeriodEnd
                            ? 'Your renewal is cancelled. Plus stays active until ${DateFormat('d MMM yyyy').format(endsOn)}.'
                            : 'Renews ${DateFormat('d MMM yyyy').format(endsOn)}.',
                        style: AuraText.tiny,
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
                    const AuraSectionTitle(title: 'What is included'),
                    const SizedBox(height: AuraSpace.sm),
                    for (final feature in data.features) ...[
                      Padding(
                        padding: const EdgeInsets.only(bottom: AuraSpace.xs),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Padding(
                              padding: EdgeInsets.only(top: 2),
                              child: Icon(
                                Icons.check_circle_rounded,
                                size: 15,
                                color: AuraColors.primary,
                              ),
                            ),
                            const SizedBox(width: AuraSpace.sm),
                            Expanded(
                              child: Text(feature, style: AuraText.small),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: AuraSpace.md),

              if (isPlus) ...[
                AuraButton(
                  label: data.cancelAtPeriodEnd
                      ? 'Resume renewal'
                      : 'Cancel renewal',
                  variant: AuraButtonVariant.secondary,
                  isLoading: _busy,
                  onPressed: () => _act(cancel: !data.cancelAtPeriodEnd),
                ),
                const SizedBox(height: AuraSpace.sm),
                Text(
                  'Cancelling stops the next renewal. Plus stays active until the '
                  'end of the period you have already paid for, and every safety '
                  'feature remains free either way.',
                  style: AuraText.tiny,
                  textAlign: TextAlign.center,
                ),
              ] else
                Text(
                  // Stated plainly rather than offering a button that cannot work.
                  'AuraPlus subscriptions are not open yet. Your first sessions '
                  'with a specialist are free in the meantime.',
                  style: AuraText.small,
                  textAlign: TextAlign.center,
                ),
            ],
          );
        },
      ),
    );
  }
}
