import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api.dart';

/// Process-wide token store. Loaded once during app bootstrap.
final tokenStoreProvider = Provider<TokenStore>((ref) => TokenStore());

/// Single API client for the whole app. The session-expiry callback is wired by
/// the auth controller so an expired refresh token cleanly returns the user to
/// the welcome screen instead of leaving them on a broken page.
final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(tokens: ref.watch(tokenStoreProvider));
});

/// Cached server data. Each family below is invalidated after the mutation that
/// changes it, so screens never show stale community or journal state.
final dashboardProvider = FutureProvider<DashboardData>((ref) async {
  return ref.watch(apiClientProvider).dashboard();
});

final profileProvider = FutureProvider<ProfileData>((ref) async {
  return ref.watch(apiClientProvider).profile();
});

final communitiesProvider = FutureProvider<List<Community>>((ref) async {
  return ref.watch(apiClientProvider).communities();
});

final feedProvider = FutureProvider<FeedPage>((ref) async {
  return ref.watch(apiClientProvider).feed();
});

final checkInStatusProvider = FutureProvider<CheckInStatus>((ref) async {
  return ref.watch(apiClientProvider).checkInStatus();
});

final checkInHistoryProvider = FutureProvider<List<CheckIn>>((ref) async {
  return ref.watch(apiClientProvider).checkIns();
});

final checkInTrendProvider = FutureProvider<TrendData>((ref) async {
  return ref.watch(apiClientProvider).checkInTrend();
});

final journalProvider = FutureProvider<List<JournalEntry>>((ref) async {
  return ref.watch(apiClientProvider).journals();
});

final pointsProvider = FutureProvider<PointsData>((ref) async {
  return ref.watch(apiClientProvider).points();
});

final membershipProvider = FutureProvider<MembershipData>((ref) async {
  return ref.watch(apiClientProvider).membership();
});

final specialistsProvider = FutureProvider<SpecialistDirectory>((ref) async {
  return ref.watch(apiClientProvider).specialists();
});

final appointmentsProvider = FutureProvider<List<Appointment>>((ref) async {
  return ref.watch(apiClientProvider).appointments();
});

final notificationsProvider = FutureProvider<List<AppNotification>>((ref) async {
  return ref.watch(apiClientProvider).notifications();
});

/// A single post plus its replies, keyed by post id.
final postProvider = FutureProvider.family<PostDetail, String>((ref, id) async {
  return ref.watch(apiClientProvider).post(id);
});

final commentsProvider =
    FutureProvider.family<List<CommentData>, String>((ref, postId) async {
  return ref.watch(apiClientProvider).comments(postId);
});

/// Auth state: the signed-in member, or null.
class AuthState {
  const AuthState({
    this.user,
    this.isLoading = true,
    this.error,
  });

  final AppUser? user;
  final bool isLoading;
  final String? error;

  bool get isSignedIn => user != null;
  bool get isStaff =>
      user?.role == 'moderator' || user?.role == 'super_admin';

  AuthState copyWith({
    AppUser? user,
    bool? isLoading,
    String? error,
    bool clearUser = false,
    bool clearError = false,
  }) {
    return AuthState(
      user: clearUser ? null : (user ?? this.user),
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? null : (error ?? this.error),
    );
  }
}

class AuthController extends Notifier<AuthState> {
  @override
  AuthState build() {
    final api = ref.watch(apiClientProvider);
    api.onSessionExpired = () {
      state = const AuthState(user: null, isLoading: false);
    };
    Future.microtask(_restore);
    return const AuthState();
  }

  /// Restores a session from secure storage and validates it against the API.
  /// Trusting cached tokens without verification would let a revoked session
  /// appear valid until the first write failed.
  Future<void> _restore() async {
    final tokens = ref.read(tokenStoreProvider);
    await tokens.load();

    if (tokens.accessToken == null) {
      state = const AuthState(isLoading: false);
      return;
    }

    try {
      final user = await ref.read(apiClientProvider).me();
      state = AuthState(user: user, isLoading: false);
    } on ApiException {
      await tokens.clear();
      state = const AuthState(isLoading: false);
    }
  }

  Future<bool> signIn(String email, String password) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final result =
          await ref.read(apiClientProvider).login(email, password);
      state = AuthState(user: result.user, isLoading: false);
      _invalidateAll();
      return true;
    } on ApiException catch (error) {
      state = AuthState(isLoading: false, error: error.message);
      return false;
    }
  }

  Future<bool> register({
    required String email,
    required String password,
    required String displayName,
    required String dateOfBirth,
    required bool acceptedTerms,
    required bool acceptedPrivacy,
    String? guardianEmail,
  }) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final result = await ref.read(apiClientProvider).register(
            email: email,
            password: password,
            displayName: displayName,
            dateOfBirth: dateOfBirth,
            acceptedTerms: acceptedTerms,
            acceptedPrivacy: acceptedPrivacy,
            guardianEmail: guardianEmail,
          );
      state = AuthState(user: result.user, isLoading: false);
      _invalidateAll();
      return true;
    } on ApiException catch (error) {
      state = AuthState(isLoading: false, error: error.message);
      return false;
    }
  }

  Future<void> signOut() async {
    await ref.read(apiClientProvider).logout();
    state = const AuthState(isLoading: false);
    _invalidateAll();
  }

  /// Drops every cached query so the next sign-in cannot see the previous
  /// member's data.
  void _invalidateAll() {
    ref.invalidate(dashboardProvider);
    ref.invalidate(profileProvider);
    ref.invalidate(communitiesProvider);
    ref.invalidate(feedProvider);
    ref.invalidate(checkInStatusProvider);
    ref.invalidate(checkInHistoryProvider);
    ref.invalidate(checkInTrendProvider);
    ref.invalidate(journalProvider);
    ref.invalidate(pointsProvider);
    ref.invalidate(membershipProvider);
    ref.invalidate(specialistsProvider);
    ref.invalidate(appointmentsProvider);
    ref.invalidate(notificationsProvider);
  }
}

final authProvider = NotifierProvider<AuthController, AuthState>(
  AuthController.new,
);
