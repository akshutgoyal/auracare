/// UI copy and enumerations shared across the Flutter app.
library;

/// The three support preferences a member chooses before posting.
///
/// The value must match the backend enum exactly — the API rejects a post without
/// one, so this isn't cosmetic.
enum SupportPreference {
  listen(
    value: 'listen',
    label: 'I just want someone to listen',
    hint: 'Replies should hold space, not fix.',
    shortLabel: 'Listening',
  ),
  suggestions(
    value: 'suggestions',
    label: 'I would appreciate practical suggestions',
    hint: 'Specific, gentle ideas are welcome.',
    shortLabel: 'Suggestions',
  ),
  resources(
    value: 'resources',
    label: 'I am looking for useful resources',
    hint: 'Share what genuinely helped you.',
    shortLabel: 'Resources',
  );

  const SupportPreference({
    required this.value,
    required this.label,
    required this.hint,
    required this.shortLabel,
  });

  final String value;
  final String label;
  final String hint;
  final String shortLabel;

  static SupportPreference fromValue(String value) => SupportPreference.values
      .firstWhere((e) => e.value == value, orElse: () => SupportPreference.listen);

  /// Guidance shown to people reading a post, so replies match the request.
  String get replyGuidance => switch (this) {
        SupportPreference.listen =>
          'This person would like to be heard. Please avoid advice unless they ask.',
        SupportPreference.suggestions =>
          'This person is open to practical ideas. Please be gentle and specific.',
        SupportPreference.resources =>
          'This person would value useful resources. Share what genuinely helped you.',
      };
}

/// Report categories, mirroring the backend enum.
enum ReportCategory {
  harassment('harassment', 'Harassment or bullying'),
  hateSpeech('hate_speech', 'Hate speech'),
  selfHarmConcern('self_harm_concern', 'Someone may be at risk'),
  spam('spam', 'Spam or promotion'),
  misinformation('misinformation', 'Misleading information'),
  privacyViolation('privacy_violation', 'Privacy violation'),
  other('other', 'Something else');

  const ReportCategory(this.value, this.label);

  final String value;
  final String label;
}

String ageBandLabel(String band) => switch (band) {
      'teen_13_15' => '13–15',
      'teen_16_17' => '16–17',
      'under_13' => 'Under 13',
      _ => 'Adult',
    };

String statusLabel(String status) => switch (status) {
      'requested' => 'Requested',
      'confirmed' => 'Confirmed',
      'completed' => 'Completed',
      'cancelled_by_user' => 'Cancelled by you',
      'cancelled_by_specialist' => 'Cancelled by specialist',
      'no_show' => 'No show',
      _ => status.replaceAll('_', ' '),
    };

/// Required wherever safety limits are described.
const kEmergencyDisclaimer =
    'AuraCare is peer support, not emergency or clinical care. If you or someone '
    'else is in immediate danger, contact your local emergency number.';
