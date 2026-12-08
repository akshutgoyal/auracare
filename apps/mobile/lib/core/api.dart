import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart'
    show kIsWeb, kReleaseMode, defaultTargetPlatform, TargetPlatform;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart' show MediaType;

/// Raised for every non-success API response so callers can branch on [code].
class ApiException implements Exception {
  ApiException(this.message, this.code, this.status, {this.details});

  final String message;
  final String code;
  final int status;
  final Object? details;

  /// True when the account is restricted or suspended.
  ///
  /// The server's own message for these codes is already written as guidance
  /// ("This account has been suspended. Contact support for help."), so screens
  /// surface `message` directly and do not need a separate branch. Kept for
  /// callers that need to distinguish this from a generic failure.
  bool get isAccessBlocked =>
      code == 'ACCOUNT_SUSPENDED' || code == 'ACCOUNT_RESTRICTED';

  bool get isSessionExpired => status == 401;

  @override
  String toString() => 'ApiException($status $code): $message';
}

/// Backing store for tokens so the keychain can be swapped in tests.
abstract interface class TokenBackend {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

/// OS keystore / keychain implementation used on devices.
class SecureTokenBackend implements TokenBackend {
  const SecureTokenBackend([this._storage = const FlutterSecureStorage()]);

  final FlutterSecureStorage _storage;

  @override
  Future<String?> read(String key) => _storage.read(key: key);

  @override
  Future<void> write(String key, String value) =>
      _storage.write(key: key, value: value);

  @override
  Future<void> delete(String key) => _storage.delete(key: key);
}

/// In-memory backend for widget/unit tests where platform channels are absent.
class MemoryTokenBackend implements TokenBackend {
  final Map<String, String> _values = {};

  @override
  Future<String?> read(String key) async => _values[key];

  @override
  Future<void> write(String key, String value) async => _values[key] = value;

  @override
  Future<void> delete(String key) async => _values.remove(key);
}

/// Secure, persistent token storage backed by the OS keystore by default.
class TokenStore {
  TokenStore({TokenBackend? backend})
    : _backend = backend ?? const SecureTokenBackend();

  final TokenBackend _backend;

  static const _accessKey = 'auracare.accessToken';
  static const _refreshKey = 'auracare.refreshToken';

  String? _cachedAccess;
  String? _cachedRefresh;

  String? get accessToken => _cachedAccess;

  /// Exposed for the refresh flow; never logged.
  String? get refreshToken => _cachedRefresh;

  Future<void> load() async {
    _cachedAccess = await _backend.read(_accessKey);
    _cachedRefresh = await _backend.read(_refreshKey);
  }

  Future<void> save({required String access, required String refresh}) async {
    _cachedAccess = access;
    _cachedRefresh = refresh;
    await _backend.write(_accessKey, access);
    await _backend.write(_refreshKey, refresh);
  }

  Future<void> clear() async {
    _cachedAccess = null;
    _cachedRefresh = null;
    await _backend.delete(_accessKey);
    await _backend.delete(_refreshKey);
  }
}

/// Single entry point to the AuraCare REST API.
///
/// The same backend serves the website and admin panel, so every write lands in
/// the shared database. Nothing here is simulated client state.
class ApiClient {
  ApiClient({required this.tokens, http.Client? httpClient})
    : _http = httpClient ?? http.Client();

  final TokenStore tokens;
  final http.Client _http;

  /// Android emulators reach the host machine at 10.0.2.2, never localhost.
  static String get baseUrl {
    // Supplied at build time: --dart-define=API_URL=https://api.example.com
    const override = String.fromEnvironment('API_URL');
    if (override.isNotEmpty) return override;

    // A release build with no API_URL would silently point at an emulator
    // address and fail at runtime for every real user. Fail loudly instead.
    if (kReleaseMode) {
      throw StateError(
        'API_URL was not provided. Release builds must be compiled with '
        '--dart-define=API_URL=https://api.auracare.example',
      );
    }

    if (kIsWeb) return 'http://localhost:4000';
    // Android emulators reach the host at 10.0.2.2, never localhost.
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:4000';
    }
    return 'http://localhost:4000';
  }

  VoidCallbackLike? onSessionExpired;

  Future<Map<String, dynamic>> _send(
    String method,
    String path, {
    Object? body,
    bool auth = true,
    bool retryOn401 = true,
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    final headers = <String, String>{
      'X-Client': 'auracare-mobile',
      if (body != null) 'Content-Type': 'application/json',
      if (auth && tokens.accessToken != null)
        'Authorization': 'Bearer ${tokens.accessToken}',
    };

    late http.Response response;
    try {
      final request = http.Request(method, uri)..headers.addAll(headers);
      if (body != null) request.body = jsonEncode(body);
      final streamed = await _http.send(request);
      response = await http.Response.fromStream(streamed);
    } on TimeoutException {
      throw ApiException(
        'The request took too long. Please try again.',
        'TIMEOUT',
        0,
      );
    } on Exception catch (error) {
      // Covers SocketException, ClientException and TLS failures without
      // importing dart:io, which is unavailable on web builds.
      if (error is ApiException) rethrow;
      throw ApiException(
        'We couldn\'t reach AuraCare. Check your connection and try again.',
        'NETWORK_ERROR',
        0,
      );
    }

    if (response.statusCode == 401 && auth && retryOn401) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        return _send(method, path, body: body, auth: auth, retryOn401: false);
      }
      await tokens.clear();
      onSessionExpired?.call();
      throw ApiException(
        'Your session has expired. Please sign in again.',
        'TOKEN_EXPIRED',
        401,
      );
    }

    if (response.statusCode == 204) return const {};

    /*
     * Decode defensively.
     *
     * A proxy can return HTML on a 502, and an empty body can carry any status.
     * Previously an empty body was treated as success regardless of status, and
     * `jsonDecode` sat outside the error wrapper, so a non-JSON reply threw a
     * raw FormatException. Callers only catch ApiException, so those errors
     * escaped: session restore left the app on the splash screen forever and
     * the sign-in button span indefinitely. Both cases now surface as a normal
     * ApiException.
     */
    final map = _decodeBody(response.body);

    if (response.statusCode >= 200 &&
        response.statusCode < 300 &&
        map['success'] == true) {
      return map;
    }

    final error = map['error'] as Map<String, dynamic>?;
    throw ApiException(
      error?['message'] as String? ??
          (map.isEmpty
              ? 'We couldn\'t read the response from AuraCare. Please try again.'
              : 'Something went wrong. Please try again.'),
      error?['code'] as String? ?? 'INTERNAL_ERROR',
      response.statusCode,
      details: error?['details'],
    );
  }

  /// Parses a JSON object body, returning an empty map when that is not possible
  /// so the status code decides success or failure rather than the body shape.
  static Map<String, dynamic> _decodeBody(String body) {
    if (body.isEmpty) return const {};
    try {
      final decoded = jsonDecode(body);
      return decoded is Map<String, dynamic> ? decoded : const {};
    } on FormatException {
      return const {};
    }
  }

  Future<bool> _tryRefresh() async {
    final refresh = tokens.refreshToken ?? await _storageRefresh();
    if (refresh == null) return false;

    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/api/auth/refresh'),
        headers: const {
          'Content-Type': 'application/json',
          'X-Client': 'auracare-mobile',
        },
        body: jsonEncode({'refreshToken': refresh}),
      );
      if (response.statusCode != 200) return false;

      /*
       * Parse defensively. A cast failure here was caught by the blanket catch
       * below and reported as "refresh impossible", which clears the tokens and
       * signs the member out with "Your session has expired" even when the
       * refresh token was still valid — a transient bad response became a forced
       * logout. Only a genuine 200 with a well-formed payload is treated as a
       * successful refresh; anything else is simply not a refresh.
       */
      final map = _decodeBody(response.body);
      if (map['success'] != true) return false;

      final data = map['data'];
      if (data is! Map<String, dynamic>) return false;
      final newTokens = data['tokens'];
      if (newTokens is! Map<String, dynamic>) return false;

      final access = newTokens['accessToken'];
      final refreshNext = newTokens['refreshToken'];
      if (access is! String || refreshNext is! String) return false;

      await tokens.save(access: access, refresh: refreshNext);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<String?> _storageRefresh() async {
    // TokenStore exposes only the access token publicly; the refresh token is
    // read straight from the store when a refresh is genuinely needed.
    return const FlutterSecureStorage().read(key: 'auracare.refreshToken');
  }

  // ── Auth ────────────────────────────────────────────────────

  Future<AuthResult> login(String email, String password) async {
    final map = await _send(
      'POST',
      '/api/auth/login',
      body: {'email': email.trim(), 'password': password},
      auth: false,
    );
    return AuthResult.fromEnvelope(map, tokens);
  }

  Future<AuthResult> register({
    required String email,
    required String password,
    required String displayName,
    required String dateOfBirth,
    required bool acceptedTerms,
    required bool acceptedPrivacy,
    String? guardianEmail,
  }) async {
    final map = await _send(
      'POST',
      '/api/auth/register',
      body: {
        'email': email.trim(),
        'password': password,
        'displayName': displayName.trim(),
        'dateOfBirth': dateOfBirth,
        'acceptedTerms': acceptedTerms,
        'acceptedPrivacy': acceptedPrivacy,
        if (guardianEmail != null && guardianEmail.isNotEmpty)
          'guardianEmail': guardianEmail.trim(),
        if (guardianEmail != null && guardianEmail.isNotEmpty)
          'isGuardianConsent': true,
      },
      auth: false,
    );
    return AuthResult.fromEnvelope(map, tokens);
  }

  Future<AppUser> me() async {
    final map = await _send('GET', '/api/auth/me');
    return AppUser.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<void> logout() async {
    try {
      await _send('POST', '/api/auth/logout', body: const {});
    } on ApiException {
      // Signing out must succeed locally even if the network call fails.
    }
    await tokens.clear();
  }

  /// Permanently deletes the signed-in member's account.
  ///
  /// The server requires the password even though the request is already
  /// authenticated: a bearer token is exactly what a stolen session carries, so it
  /// must not be sufficient on its own. Every refresh token is revoked as part of
  /// deletion, so the caller has to clear local credentials afterwards.
  Future<String> deleteAccount({
    required String password,
    String? reason,
  }) async {
    final map = await _send(
      'DELETE',
      '/api/users/me',
      body: {
        'password': password,
        if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
      },
    );
    return (map['data'] as Map<String, dynamic>)['message'] as String;
  }

  /// Asks the server to email a fresh guardian-consent link.
  ///
  /// Only meaningful for a minor whose consent is still outstanding; the server
  /// refuses when there is nothing to resend.
  Future<void> resendGuardianConsent() async {
    await _send('POST', '/api/auth/resend-guardian-consent', body: const {});
  }

  Future<String> forgotPassword(String email) async {
    final map = await _send(
      'POST',
      '/api/auth/forgot-password',
      body: {'email': email.trim()},
      auth: false,
    );
    return (map['data'] as Map<String, dynamic>)['message'] as String;
  }

  // ── Dashboard ───────────────────────────────────────────────

  Future<DashboardData> dashboard() async {
    final map = await _send('GET', '/api/users/me/dashboard');
    return DashboardData.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<ProfileData> profile() async {
    final map = await _send('GET', '/api/users/me/profile');
    return ProfileData.fromJson(map['data'] as Map<String, dynamic>);
  }

  // ── Avatar uploads ──────────────────────────────────────────

  /// Whether this deployment accepts uploads. Used to hide the control
  /// entirely rather than offering an action that would fail.
  Future<bool> avatarUploadEnabled() async {
    final map = await _send('GET', '/api/uploads/capabilities');
    final data = map['data'] as Map<String, dynamic>;
    return data['avatarUpload'] == true;
  }

  /// Upload a new avatar. Returns the stored URL.
  Future<String> uploadAvatar({
    required List<int> bytes,
    required String filename,
    required String contentType,
  }) async {
    final uri = Uri.parse('$baseUrl/api/uploads/avatar');
    final request = http.MultipartRequest('POST', uri)
      ..headers['X-Client'] = 'auracare-mobile'
      ..files.add(
        http.MultipartFile.fromBytes(
          'avatar',
          bytes,
          filename: filename,
          contentType: MediaType.parse(contentType),
        ),
      );

    if (tokens.accessToken != null) {
      request.headers['Authorization'] = 'Bearer ${tokens.accessToken}';
    }

    final response = await _sendMultipart(request);
    final data = response['data'] as Map<String, dynamic>;
    return data['avatarUrl'] as String;
  }

  Future<void> removeAvatar() async {
    await _send('DELETE', '/api/uploads/avatar');
  }

  /// Send a multipart request, reusing the same error and refresh handling as
  /// [_send]. Kept separate because http.MultipartRequest cannot be replayed
  /// after the stream has been consumed, so a 401 has to be handled by
  /// rebuilding the request.
  Future<Map<String, dynamic>> _sendMultipart(
    http.MultipartRequest request, {
    bool retryOn401 = true,
  }) async {
    late http.Response response;
    try {
      final streamed = await _http.send(request);
      response = await http.Response.fromStream(streamed);
    } on TimeoutException {
      throw ApiException(
        'The upload took too long. Please try again.',
        'TIMEOUT',
        0,
      );
    } on Exception catch (error) {
      if (error is ApiException) rethrow;
      throw ApiException(
        'We couldn\'t reach AuraCare. Check your connection and try again.',
        'NETWORK_ERROR',
        0,
      );
    }

    if (response.statusCode == 401 && retryOn401) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        throw ApiException(
          'Your session was refreshed. Please select the photo again.',
          'RETRY_NEEDED',
          401,
        );
      }
      await tokens.clear();
      onSessionExpired?.call();
      throw ApiException(
        'Your session has expired. Please sign in again.',
        'TOKEN_EXPIRED',
        401,
      );
    }

    if (response.statusCode == 204) return const {};

    // Same defensive decode as `_send`; see the note there.
    final map = _decodeBody(response.body);

    if (response.statusCode >= 200 &&
        response.statusCode < 300 &&
        map['success'] == true) {
      return map;
    }

    final error = map['error'] as Map<String, dynamic>?;
    throw ApiException(
      error?['message'] as String? ??
          'We couldn\'t read the response from AuraCare. Please try again.',
      error?['code'] as String? ?? 'INTERNAL_ERROR',
      response.statusCode,
      details: error?['details'],
    );
  }

  // ── Communities ─────────────────────────────────────────────

  Future<List<Community>> communities() async {
    final map = await _send('GET', '/api/communities');
    final list = map['data'] as List<dynamic>;
    return list
        .map((e) => Community.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<void> joinCommunity(String slug) =>
      _send('POST', '/api/communities/$slug/join', body: const {});

  Future<void> leaveCommunity(String slug) =>
      _send('DELETE', '/api/communities/$slug/leave');

  // ── Posts ───────────────────────────────────────────────────

  Future<FeedPage> feed({int page = 1, String? communityId}) async {
    final query = StringBuffer('?pageSize=20&page=$page');
    if (communityId != null) query.write('&communityId=$communityId');
    final map = await _send('GET', '/api/posts$query');
    return FeedPage.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<PostDetail> post(String id) async {
    final map = await _send('GET', '/api/posts/$id');
    return PostDetail.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<String> createPost({
    required String communityId,
    required String title,
    required String body,
    required String supportPreference,
  }) async {
    final map = await _send(
      'POST',
      '/api/posts',
      body: {
        'communityId': communityId,
        'title': title.trim(),
        'body': body.trim(),
        'supportPreference': supportPreference,
      },
    );
    return (map['data'] as Map<String, dynamic>)['id'] as String;
  }

  Future<List<CommentData>> comments(String postId) async {
    final map = await _send('GET', '/api/posts/$postId/comments');
    final list = map['data'] as List<dynamic>;
    return list
        .map((e) => CommentData.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<void> addComment(String postId, String body) =>
      _send('POST', '/api/posts/$postId/comments', body: {'body': body.trim()});

  Future<bool> appreciate(String postId) async {
    final map = await _send(
      'POST',
      '/api/posts/$postId/appreciate',
      body: const {},
    );
    return (map['data'] as Map<String, dynamic>)['appreciated'] as bool? ??
        false;
  }

  Future<void> report({
    required String targetType,
    required String targetId,
    required String category,
    required String reason,
  }) => _send(
    'POST',
    '/api/reports',
    body: {
      'targetType': targetType,
      'targetId': targetId,
      'category': category,
      'reason': reason,
    },
  );

  Future<void> blockUser(String userId) =>
      _send('POST', '/api/users/me/blocks', body: {'userId': userId});

  // ── AuraCheck ───────────────────────────────────────────────

  Future<CheckInStatus> checkInStatus() async {
    final map = await _send('GET', '/api/checkins/today');
    return CheckInStatus.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<List<CheckIn>> checkIns() async {
    final map = await _send('GET', '/api/checkins?pageSize=20');
    final data = map['data'] as Map<String, dynamic>;
    final items = data['items'] as List<dynamic>;
    return items
        .map((e) => CheckIn.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<void> createCheckIn({
    required String kind,
    required int moodScore,
    int? energyScore,
    String? reflection,
  }) => _send(
    'POST',
    '/api/checkins',
    body: {
      'kind': kind,
      'moodScore': moodScore,
      'energyScore': ?energyScore,
      if (reflection != null && reflection.trim().isNotEmpty)
        'reflection': reflection.trim(),
    },
  );

  Future<TrendData> checkInTrend() async {
    final map = await _send('GET', '/api/checkins/trend');
    return TrendData.fromJson(map['data'] as Map<String, dynamic>);
  }

  // ── Journal (private, encrypted server-side) ────────────────

  Future<List<JournalEntry>> journals() async {
    final map = await _send('GET', '/api/journals?pageSize=30');
    final data = map['data'] as Map<String, dynamic>;
    final items = data['items'] as List<dynamic>;
    return items
        .map((e) => JournalEntry.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<void> createJournal({
    String? title,
    required String body,
    int? mood,
  }) => _send(
    'POST',
    '/api/journals',
    body: {
      if (title != null && title.trim().isNotEmpty) 'title': title.trim(),
      'body': body.trim(),
      'mood': ?mood,
    },
  );

  Future<void> deleteJournal(String id) => _send('DELETE', '/api/journals/$id');

  // ── AuraPoints ──────────────────────────────────────────────

  Future<PointsData> points() async {
    final map = await _send('GET', '/api/points/me');
    return PointsData.fromJson(map['data'] as Map<String, dynamic>);
  }

  // ── Membership ──────────────────────────────────────────────

  Future<MembershipData> membership() async {
    final map = await _send('GET', '/api/memberships/me');
    return MembershipData.fromJson(map['data'] as Map<String, dynamic>);
  }

  // ── Specialists & appointments ──────────────────────────────

  Future<SpecialistDirectory> specialists() async {
    final map = await _send('GET', '/api/specialists');
    return SpecialistDirectory.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<List<Appointment>> appointments() async {
    final map = await _send('GET', '/api/appointments/me');
    final list = map['data'] as List<dynamic>;
    return list
        .map((e) => Appointment.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<SpecialistDetail> specialist(String id) async {
    final map = await _send('GET', '/api/specialists/$id');
    return SpecialistDetail.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<Appointment> bookAppointment({
    required String specialistId,
    required String availabilityId,
    String? notes,
  }) async {
    final map = await _send(
      'POST',
      '/api/appointments',
      body: {
        'specialistId': specialistId,
        'availabilityId': availabilityId,
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    );
    return Appointment.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<void> cancelAppointment(String id, {String? reason}) => _send(
    'POST',
    '/api/appointments/$id/cancel',
    body: {if (reason != null && reason.isNotEmpty) 'reason': reason},
  );

  // ── Conversations ───────────────────────────────────────────

  Future<List<ThreadSummary>> threads() async {
    final map = await _send('GET', '/api/threads');
    return (map['data'] as List<dynamic>)
        .map((e) => ThreadSummary.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<ThreadSummary> openThread(String appointmentId) async {
    final map = await _send(
      'POST',
      '/api/threads',
      body: {'appointmentId': appointmentId},
    );
    return ThreadSummary.fromJson(map['data'] as Map<String, dynamic>);
  }

  /// Messages, optionally only those newer than [after].
  ///
  /// The cursor matters: the thread screen polls, and without it every poll would
  /// resend the entire history.
  Future<List<ChatMessage>> threadMessages(
    String threadId, {
    DateTime? after,
  }) async {
    final query = after == null
        ? ''
        : '?after=${Uri.encodeComponent(after.toUtc().toIso8601String())}';
    final map = await _send('GET', '/api/threads/$threadId/messages$query');
    return (map['data'] as List<dynamic>)
        .map((e) => ChatMessage.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<ChatMessage> sendThreadMessage(String threadId, String body) async {
    final map = await _send(
      'POST',
      '/api/threads/$threadId/messages',
      body: {'body': body},
    );
    return ChatMessage.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<void> markThreadRead(String threadId) =>
      _send('POST', '/api/threads/$threadId/read', body: const {});

  /// Emails the guardian a read-only session link. Under-18 accounts only.
  Future<String> requestGuardianAccess() async {
    final map = await _send(
      'POST',
      '/api/guardian/access-link',
      body: const {},
    );
    return (map['data'] as Map<String, dynamic>)['message'] as String;
  }

  // ── Notifications ───────────────────────────────────────────

  Future<List<AppNotification>> notifications() async {
    final map = await _send('GET', '/api/notifications?pageSize=30');
    final data = map['data'] as Map<String, dynamic>;
    final items = data['items'] as List<dynamic>;
    return items
        .map((e) => AppNotification.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<void> markNotificationRead(String id) =>
      _send('POST', '/api/notifications/$id/read', body: const {});

  Future<void> markAllNotificationsRead() =>
      _send('POST', '/api/notifications/read-all', body: const {});

  Future<void> deleteNotification(String id) =>
      _send('DELETE', '/api/notifications/$id');

  // ── Workshops ───────────────────────────────────────────────

  Future<List<Workshop>> workshops() async {
    final map = await _send('GET', '/api/workshops');
    return (map['data'] as List<dynamic>)
        .map((e) => Workshop.fromJson(e as Map<String, dynamic>))
        .toList(growable: false);
  }

  Future<void> registerForWorkshop(String id) =>
      _send('POST', '/api/workshops/$id/register', body: const {});

  Future<void> leaveWorkshop(String id) =>
      _send('DELETE', '/api/workshops/$id/register');

  // ── Membership ──────────────────────────────────────────────

  /// Cancels the AuraPlus renewal. Access continues to the end of the period.
  Future<MembershipActionResult> cancelMembership() async {
    final map = await _send(
      'POST',
      '/api/memberships/me/cancel',
      body: const {},
    );
    return MembershipActionResult.fromJson(map['data'] as Map<String, dynamic>);
  }

  Future<MembershipActionResult> resumeMembership() async {
    final map = await _send(
      'POST',
      '/api/memberships/me/resume',
      body: const {},
    );
    return MembershipActionResult.fromJson(map['data'] as Map<String, dynamic>);
  }
}

typedef VoidCallbackLike = void Function();

// ── Models ────────────────────────────────────────────────────

class AppUser {
  const AppUser({
    required this.id,
    required this.email,
    required this.displayName,
    required this.role,
    required this.ageBand,
    required this.emailVerified,
    this.avatarUrl,
    this.guardianPending = false,
  });

  final String id;
  final String email;
  final String displayName;
  final String role;
  final String ageBand;
  final bool emailVerified;
  final String? avatarUrl;

  /// A minor is waiting for a guardian to approve the account.
  final bool guardianPending;

  /// Under-18 accounts have a guardian on record and the visibility controls that
  /// go with it. Derived from the band rather than a server flag so the UI does not
  /// depend on a field an older client might not receive.
  bool get isMinor => ageBand == 'teen_13_15' || ageBand == 'teen_16_17';

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
    id: json['id'] as String,
    email: json['email'] as String,
    displayName: json['displayName'] as String,
    role: json['role'] as String,
    ageBand: json['ageBand'] as String,
    emailVerified: json['emailVerified'] as bool? ?? false,
    avatarUrl: json['avatarUrl'] as String?,
    guardianPending: json['guardianPending'] as bool? ?? false,
  );
}

class AuthResult {
  const AuthResult(this.user);

  final AppUser user;

  static Future<AuthResult> fromEnvelope(
    Map<String, dynamic> map,
    TokenStore tokens,
  ) async {
    final data = map['data'] as Map<String, dynamic>;
    final tokenData = data['tokens'] as Map<String, dynamic>;
    await tokens.save(
      access: tokenData['accessToken'] as String,
      refresh: tokenData['refreshToken'] as String,
    );
    return AuthResult(AppUser.fromJson(data['user'] as Map<String, dynamic>));
  }
}

class DashboardData {
  const DashboardData({
    required this.circlesJoined,
    required this.auraPoints,
    required this.checkedInToday,
    required this.unreadNotifications,
    required this.membershipTier,
    required this.pricingLabel,
    required this.upcomingAppointments,
    required this.circles,
    this.lastCheckInAt,
  });

  final int circlesJoined;
  final int auraPoints;
  final bool checkedInToday;
  final int unreadNotifications;
  final String membershipTier;
  final String pricingLabel;
  final int upcomingAppointments;
  final List<CircleSummary> circles;
  final String? lastCheckInAt;

  factory DashboardData.fromJson(Map<String, dynamic> json) {
    final check = json['auraCheck'] as Map<String, dynamic>? ?? const {};
    final membership = json['membership'] as Map<String, dynamic>? ?? const {};
    final appts = json['appointments'] as Map<String, dynamic>? ?? const {};
    final circles = json['circles'] as List<dynamic>? ?? const [];

    return DashboardData(
      circlesJoined: json['circlesJoined'] as int? ?? 0,
      auraPoints: json['auraPoints'] as int? ?? 0,
      checkedInToday: check['checkedInToday'] as bool? ?? false,
      lastCheckInAt: check['lastCheckInAt'] as String?,
      unreadNotifications: json['unreadNotifications'] as int? ?? 0,
      membershipTier: membership['tier'] as String? ?? 'free',
      pricingLabel:
          membership['pricingLabel'] as String? ?? 'Pricing to be announced',
      upcomingAppointments: appts['upcomingCount'] as int? ?? 0,
      circles: circles
          .map((e) => CircleSummary.fromJson(e as Map<String, dynamic>))
          .toList(growable: false),
    );
  }
}

class CircleSummary {
  const CircleSummary({
    required this.id,
    required this.name,
    required this.slug,
    required this.category,
  });

  final String id;
  final String name;
  final String slug;
  final String category;

  factory CircleSummary.fromJson(Map<String, dynamic> json) => CircleSummary(
    id: json['id'] as String,
    name: json['name'] as String,
    slug: json['slug'] as String,
    category: json['category'] as String? ?? '',
  );
}

class ProfileData {
  const ProfileData({
    required this.displayName,
    required this.ageBand,
    required this.pointsBalance,
    required this.membershipTier,
    this.avatarUrl,
    this.bio,
    this.interests = const [],
  });

  final String displayName;
  final String ageBand;
  final int pointsBalance;
  final String membershipTier;
  final String? avatarUrl;
  final String? bio;
  final List<String> interests;

  factory ProfileData.fromJson(Map<String, dynamic> json) => ProfileData(
    displayName: json['displayName'] as String,
    ageBand: json['ageBand'] as String,
    pointsBalance: json['pointsBalance'] as int? ?? 0,
    membershipTier: json['membershipTier'] as String? ?? 'free',
    avatarUrl: json['avatarUrl'] as String?,
    bio: json['bio'] as String?,
    interests: (json['interests'] as List<dynamic>? ?? const [])
        .map((e) => e as String)
        .toList(growable: false),
  );
}

class Community {
  const Community({
    required this.id,
    required this.slug,
    required this.name,
    required this.description,
    required this.category,
    required this.ageBands,
    required this.memberCount,
    required this.postCount,
    required this.isMember,
    required this.guidelines,
  });

  final String id;
  final String slug;
  final String name;
  final String description;
  final String category;
  final List<String> ageBands;
  final int memberCount;
  final int postCount;
  final bool isMember;
  final List<String> guidelines;

  factory Community.fromJson(Map<String, dynamic> json) => Community(
    id: json['id'] as String,
    slug: json['slug'] as String,
    name: json['name'] as String,
    description: json['description'] as String? ?? '',
    category: json['category'] as String? ?? '',
    ageBands: (json['ageBands'] as List<dynamic>? ?? const [])
        .map((e) => e as String)
        .toList(growable: false),
    memberCount: json['memberCount'] as int? ?? 0,
    postCount: json['postCount'] as int? ?? 0,
    isMember: json['isMember'] as bool? ?? false,
    guidelines: (json['guidelines'] as List<dynamic>? ?? const [])
        .map((e) => e as String)
        .toList(growable: false),
  );
}

class FeedPost {
  const FeedPost({
    required this.id,
    required this.communityName,
    required this.authorName,
    required this.title,
    required this.body,
    required this.supportPreference,
    required this.likeCount,
    required this.commentCount,
    required this.hasLiked,
    required this.createdAt,
  });

  final String id;
  final String communityName;
  final String authorName;
  final String title;
  final String body;
  final String supportPreference;
  final int likeCount;
  final int commentCount;
  final bool hasLiked;
  final DateTime createdAt;

  factory FeedPost.fromJson(Map<String, dynamic> json) => FeedPost(
    id: json['id'] as String,
    communityName: json['communityName'] as String? ?? '',
    authorName: json['authorName'] as String? ?? 'AuraCare member',
    title: json['title'] as String,
    body: json['body'] as String,
    supportPreference: json['supportPreference'] as String? ?? 'listen',
    likeCount: json['likeCount'] as int? ?? 0,
    commentCount: json['commentCount'] as int? ?? 0,
    hasLiked: json['hasLiked'] as bool? ?? false,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class FeedPage {
  const FeedPage({required this.items, required this.total});

  final List<FeedPost> items;
  final int total;

  factory FeedPage.fromJson(Map<String, dynamic> json) {
    final meta = json['meta'] as Map<String, dynamic>? ?? const {};
    return FeedPage(
      items: (json['items'] as List<dynamic>? ?? const [])
          .map((e) => FeedPost.fromJson(e as Map<String, dynamic>))
          .toList(growable: false),
      total: meta['total'] as int? ?? 0,
    );
  }
}

class PostDetail {
  const PostDetail({
    required this.id,
    required this.communityName,
    required this.authorId,
    required this.authorName,
    required this.title,
    required this.body,
    required this.supportPreference,
    required this.likeCount,
    required this.commentCount,
    required this.hasLiked,
    required this.createdAt,
  });

  final String id;
  final String communityName;
  final String authorId;
  final String authorName;
  final String title;
  final String body;
  final String supportPreference;
  final int likeCount;
  final int commentCount;
  final bool hasLiked;
  final DateTime createdAt;

  factory PostDetail.fromJson(Map<String, dynamic> json) => PostDetail(
    id: json['id'] as String,
    communityName: json['communityName'] as String? ?? '',
    authorId: json['authorId'] as String? ?? '',
    authorName: json['authorName'] as String? ?? 'AuraCare member',
    title: json['title'] as String,
    body: json['body'] as String,
    supportPreference: json['supportPreference'] as String? ?? 'listen',
    likeCount: json['likeCount'] as int? ?? 0,
    commentCount: json['commentCount'] as int? ?? 0,
    hasLiked: json['hasLiked'] as bool? ?? false,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class CommentData {
  const CommentData({
    required this.id,
    required this.authorName,
    required this.body,
    required this.createdAt,
  });

  final String id;
  final String authorName;
  final String body;
  final DateTime createdAt;

  factory CommentData.fromJson(Map<String, dynamic> json) => CommentData(
    id: json['id'] as String,
    authorName: json['authorName'] as String? ?? 'AuraCare member',
    body: json['body'] as String,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class CheckInStatus {
  const CheckInStatus({required this.dailyCompleted, required this.weeklyDue});

  final bool dailyCompleted;
  final bool weeklyDue;

  factory CheckInStatus.fromJson(Map<String, dynamic> json) => CheckInStatus(
    dailyCompleted: json['dailyCompleted'] as bool? ?? false,
    weeklyDue: json['weeklyDue'] as bool? ?? false,
  );
}

class CheckIn {
  const CheckIn({
    required this.id,
    required this.kind,
    required this.moodScore,
    required this.createdAt,
    this.energyScore,
    this.reflection,
  });

  final String id;
  final String kind;
  final int moodScore;
  final int? energyScore;
  final String? reflection;
  final DateTime createdAt;

  factory CheckIn.fromJson(Map<String, dynamic> json) => CheckIn(
    id: json['id'] as String,
    kind: json['kind'] as String,
    moodScore: json['moodScore'] as int,
    energyScore: json['energyScore'] as int?,
    reflection: json['reflection'] as String?,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class TrendData {
  const TrendData({required this.disclaimer, required this.points});

  final String disclaimer;
  final List<TrendPoint> points;

  factory TrendData.fromJson(Map<String, dynamic> json) => TrendData(
    disclaimer: json['disclaimer'] as String? ?? '',
    points: (json['points'] as List<dynamic>? ?? const [])
        .map((e) => TrendPoint.fromJson(e as Map<String, dynamic>))
        .toList(growable: false),
  );
}

class TrendPoint {
  const TrendPoint({required this.date, this.mood});

  final String date;
  final int? mood;

  factory TrendPoint.fromJson(Map<String, dynamic> json) =>
      TrendPoint(date: json['date'] as String, mood: json['mood'] as int?);
}

class JournalEntry {
  const JournalEntry({
    required this.id,
    required this.body,
    required this.createdAt,
    this.title,
    this.mood,
  });

  final String id;
  final String? title;
  final String body;
  final int? mood;
  final DateTime createdAt;

  factory JournalEntry.fromJson(Map<String, dynamic> json) => JournalEntry(
    id: json['id'] as String,
    title: json['title'] as String?,
    body: json['body'] as String? ?? '',
    mood: json['mood'] as int?,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class PointsData {
  const PointsData({
    required this.balance,
    required this.lifetimeEarned,
    required this.badges,
    required this.recent,
    required this.policy,
  });

  final int balance;
  final int lifetimeEarned;
  final List<BadgeData> badges;
  final List<PointsTransaction> recent;
  final String policy;

  factory PointsData.fromJson(Map<String, dynamic> json) => PointsData(
    balance: json['balance'] as int? ?? 0,
    lifetimeEarned: json['lifetimeEarned'] as int? ?? 0,
    badges: (json['badges'] as List<dynamic>? ?? const [])
        .map((e) => BadgeData.fromJson(e as Map<String, dynamic>))
        .toList(growable: false),
    recent: (json['recent'] as List<dynamic>? ?? const [])
        .map((e) => PointsTransaction.fromJson(e as Map<String, dynamic>))
        .toList(growable: false),
    policy: (json['policy'] as Map<String, dynamic>?)?['note'] as String? ?? '',
  );
}

class BadgeData {
  const BadgeData({
    required this.id,
    required this.name,
    required this.description,
  });

  final String id;
  final String name;
  final String description;

  factory BadgeData.fromJson(Map<String, dynamic> json) => BadgeData(
    id: json['id'] as String,
    name: json['name'] as String,
    description: json['description'] as String? ?? '',
  );
}

class PointsTransaction {
  const PointsTransaction({
    required this.id,
    required this.amount,
    required this.reason,
    required this.createdAt,
    this.note,
  });

  final String id;
  final int amount;
  final String reason;
  final String? note;
  final DateTime createdAt;

  factory PointsTransaction.fromJson(Map<String, dynamic> json) =>
      PointsTransaction(
        id: json['id'] as String,
        amount: json['amount'] as int,
        reason: json['reason'] as String,
        note: json['note'] as String?,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}

class MembershipData {
  const MembershipData({
    required this.tier,
    required this.status,
    required this.pricingLabel,
    required this.features,
    this.currentPeriodEnd,
    this.cancelAtPeriodEnd = false,
  });

  final String tier;
  final String status;
  final String pricingLabel;
  final List<String> features;
  final String? currentPeriodEnd;
  final bool cancelAtPeriodEnd;

  factory MembershipData.fromJson(Map<String, dynamic> json) => MembershipData(
    tier: json['tier'] as String? ?? 'free',
    status: json['status'] as String? ?? 'active',
    pricingLabel: json['pricingLabel'] as String? ?? 'Pricing to be announced',
    currentPeriodEnd: json['currentPeriodEnd'] as String?,
    cancelAtPeriodEnd: json['cancelAtPeriodEnd'] as bool? ?? false,
    features: (json['features'] as List<dynamic>? ?? const [])
        .where((e) => (e as Map<String, dynamic>)['included'] == true)
        .map((e) => (e as Map<String, dynamic>)['label'] as String)
        .toList(growable: false),
  );
}

class SpecialistDirectory {
  const SpecialistDirectory({
    required this.items,
    required this.bookingNotice,
    required this.bookingsEnabled,
  });

  final List<SpecialistSummary> items;
  final String bookingNotice;
  final bool bookingsEnabled;

  factory SpecialistDirectory.fromJson(Map<String, dynamic> json) =>
      SpecialistDirectory(
        items: (json['items'] as List<dynamic>? ?? const [])
            .map((e) => SpecialistSummary.fromJson(e as Map<String, dynamic>))
            .toList(growable: false),
        bookingNotice: json['bookingNotice'] as String? ?? '',
        bookingsEnabled: json['bookingsEnabled'] as bool? ?? false,
      );
}

class SpecialistSummary {
  const SpecialistSummary({
    required this.id,
    required this.displayName,
    required this.headline,
    required this.expertise,
    required this.isDemo,
    required this.status,
    this.sessionFeeInr,
  });

  final String id;
  final String displayName;
  final String headline;
  final List<String> expertise;
  final bool isDemo;
  final String status;
  final int? sessionFeeInr;

  factory SpecialistSummary.fromJson(Map<String, dynamic> json) =>
      SpecialistSummary(
        id: json['id'] as String,
        displayName: json['displayName'] as String,
        headline: json['headline'] as String? ?? '',
        expertise: (json['expertise'] as List<dynamic>? ?? const [])
            .map((e) => e as String)
            .toList(growable: false),
        isDemo: json['isDemo'] as bool? ?? false,
        status: json['status'] as String? ?? 'demo',
        sessionFeeInr: json['sessionFeeInr'] as int?,
      );
}

class Appointment {
  const Appointment({
    required this.id,
    required this.specialistName,
    required this.status,
    required this.mode,
    required this.startsAt,
    required this.isDemonstration,
    this.meetingUrl,
    this.threadId,
    this.feeInr,
    this.isFreeSession = false,
    this.notes,
    this.specialistId,
  });

  final String id;
  final String specialistName;
  final String status;
  final String mode;
  final DateTime startsAt;
  final bool isDemonstration;

  /// Where the session happens. Null until the specialist publishes it.
  final String? meetingUrl;

  /// Null until a conversation exists for this booking.
  final String? threadId;

  final int? feeInr;
  final bool isFreeSession;
  final String? notes;
  final String? specialistId;

  /// Sessions can only be joined and messaged once confirmed.
  bool get isActive => status == 'confirmed' || status == 'completed';

  factory Appointment.fromJson(Map<String, dynamic> json) => Appointment(
    id: json['id'] as String,
    specialistName: json['specialistName'] as String? ?? '',
    status: json['status'] as String? ?? 'requested',
    mode: json['mode'] as String? ?? 'video',
    startsAt: DateTime.parse(json['startsAt'] as String),
    isDemonstration: json['isDemonstration'] as bool? ?? false,
    meetingUrl: json['meetingUrl'] as String?,
    threadId: json['threadId'] as String?,
    feeInr: json['feeInr'] as int?,
    isFreeSession: json['isFreeSession'] as bool? ?? false,
    notes: json['notes'] as String?,
    specialistId: json['specialistId'] as String?,
  );
}

class SpecialistDetail {
  const SpecialistDetail({
    required this.id,
    required this.displayName,
    required this.headline,
    required this.bio,
    required this.expertise,
    required this.languages,
    required this.isDemo,
    required this.status,
    required this.availability,
    required this.bookingsEnabled,
    required this.bookingNotice,
    this.sessionFeeInr,
    this.yearsExperience,
    this.freeSessionsRemaining,
  });

  final String id;
  final String displayName;
  final String headline;
  final String bio;
  final List<String> expertise;
  final List<String> languages;
  final bool isDemo;
  final String status;
  final List<AvailabilitySlot> availability;
  final bool bookingsEnabled;
  final String bookingNotice;
  final int? sessionFeeInr;
  final int? yearsExperience;

  /// The signed-in member's remaining free sessions. Null when anonymous.
  final int? freeSessionsRemaining;

  factory SpecialistDetail.fromJson(Map<String, dynamic> json) =>
      SpecialistDetail(
        id: json['id'] as String,
        displayName: json['displayName'] as String,
        headline: json['headline'] as String? ?? '',
        bio: json['bio'] as String? ?? '',
        expertise: (json['expertise'] as List<dynamic>? ?? const [])
            .map((e) => e as String)
            .toList(growable: false),
        languages: (json['languages'] as List<dynamic>? ?? const [])
            .map((e) => e as String)
            .toList(growable: false),
        isDemo: json['isDemo'] as bool? ?? false,
        status: json['status'] as String? ?? 'demo',
        availability: (json['availability'] as List<dynamic>? ?? const [])
            .map((e) => AvailabilitySlot.fromJson(e as Map<String, dynamic>))
            .toList(growable: false),
        bookingsEnabled: json['bookingsEnabled'] as bool? ?? false,
        bookingNotice: json['bookingNotice'] as String? ?? '',
        sessionFeeInr: json['sessionFeeInr'] as int?,
        yearsExperience: json['yearsExperience'] as int?,
        freeSessionsRemaining: json['freeSessionsRemaining'] as int?,
      );
}

class AvailabilitySlot {
  const AvailabilitySlot({
    required this.id,
    required this.startsAt,
    required this.isBooked,
    required this.mode,
  });

  final String id;
  final DateTime startsAt;
  final bool isBooked;
  final String mode;

  factory AvailabilitySlot.fromJson(Map<String, dynamic> json) =>
      AvailabilitySlot(
        id: json['id'] as String,
        startsAt: DateTime.parse(json['startsAt'] as String),
        isBooked: json['isBooked'] as bool? ?? false,
        mode: json['mode'] as String? ?? 'video',
      );
}

class ThreadSummary {
  const ThreadSummary({
    required this.id,
    required this.counterpartName,
    required this.closed,
    required this.closesAt,
    required this.sessionAt,
    this.lastMessageAt,
    this.unread = 0,
  });

  final String id;
  final String counterpartName;
  final bool closed;
  final DateTime closesAt;
  final DateTime sessionAt;
  final DateTime? lastMessageAt;
  final int unread;

  factory ThreadSummary.fromJson(Map<String, dynamic> json) => ThreadSummary(
    id: json['id'] as String,
    counterpartName: json['counterpartName'] as String? ?? 'Specialist',
    closed: json['closed'] as bool? ?? false,
    closesAt: DateTime.parse(json['closesAt'] as String),
    sessionAt: DateTime.parse(json['sessionAt'] as String),
    lastMessageAt: json['lastMessageAt'] == null
        ? null
        : DateTime.parse(json['lastMessageAt'] as String),
    unread: json['unread'] as int? ?? 0,
  );
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.body,
    required this.senderName,
    required this.mine,
    required this.createdAt,
    this.pending = false,
  });

  final String id;
  final String body;
  final String senderName;
  final bool mine;
  final DateTime createdAt;

  /// True for a message shown optimistically before the server confirmed it.
  final bool pending;

  ChatMessage copyWith({bool? pending}) => ChatMessage(
    id: id,
    body: body,
    senderName: senderName,
    mine: mine,
    createdAt: createdAt,
    pending: pending ?? this.pending,
  );

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
    id: json['id'] as String,
    body: json['body'] as String? ?? '',
    senderName: json['senderName'] as String? ?? '',
    mine: json['mine'] as bool? ?? false,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class Workshop {
  const Workshop({
    required this.id,
    required this.title,
    required this.description,
    required this.hostName,
    required this.startsAt,
    required this.endsAt,
    required this.capacity,
    required this.attendeeCount,
    required this.plusOnly,
    required this.isRegistered,
  });

  final String id;
  final String title;
  final String description;
  final String hostName;
  final DateTime startsAt;
  final DateTime endsAt;
  final int capacity;
  final int attendeeCount;

  /// Plus-only workshops refuse registration for free members, so the button has
  /// to explain why rather than simply failing when pressed.
  final bool plusOnly;
  final bool isRegistered;

  int get placesLeft => (capacity - attendeeCount).clamp(0, capacity);
  bool get isFull => placesLeft == 0;

  factory Workshop.fromJson(Map<String, dynamic> json) => Workshop(
    id: json['id'] as String,
    title: json['title'] as String,
    description: json['description'] as String? ?? '',
    hostName: json['hostName'] as String? ?? '',
    startsAt: DateTime.parse(json['startsAt'] as String),
    endsAt: DateTime.parse(json['endsAt'] as String),
    capacity: json['capacity'] as int? ?? 0,
    attendeeCount: json['attendeeCount'] as int? ?? 0,
    plusOnly: json['plusOnly'] as bool? ?? false,
    isRegistered: json['isRegistered'] as bool? ?? false,
  );
}

class MembershipActionResult {
  const MembershipActionResult({
    required this.message,
    required this.cancelAtPeriodEnd,
    this.currentPeriodEnd,
  });

  final String message;
  final bool cancelAtPeriodEnd;
  final String? currentPeriodEnd;

  factory MembershipActionResult.fromJson(Map<String, dynamic> json) =>
      MembershipActionResult(
        message: json['message'] as String? ?? 'Done.',
        cancelAtPeriodEnd: json['cancelAtPeriodEnd'] as bool? ?? false,
        currentPeriodEnd: json['currentPeriodEnd'] as String?,
      );
}

class AppNotification {
  const AppNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.isRead,
    required this.createdAt,
  });

  final String id;
  final String type;
  final String title;
  final String body;
  final bool isRead;
  final DateTime createdAt;

  factory AppNotification.fromJson(Map<String, dynamic> json) =>
      AppNotification(
        id: json['id'] as String,
        type: json['type'] as String,
        title: json['title'] as String,
        body: json['body'] as String,
        isRead: json['isRead'] as bool? ?? false,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}
