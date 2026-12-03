import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';
import '../circles/circles_screen.dart';
import '../home/home_screen.dart';
import '../journal/journal_screen.dart';
import '../profile/profile_screen.dart';
import '../wellbeing/checkin_screen.dart';

/// Bottom-navigation shell for the signed-in app.
///
/// Screens are kept alive with an IndexedStack so scroll position and in-flight
/// queries survive tab switches — the pattern members expect from a native app.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  static const _destinations = [
    NavigationDestination(
      icon: Icon(Icons.home_outlined),
      selectedIcon: Icon(Icons.home_rounded),
      label: 'Home',
    ),
    NavigationDestination(
      icon: Icon(Icons.people_outline_rounded),
      selectedIcon: Icon(Icons.people_rounded),
      label: 'Circles',
    ),
    NavigationDestination(
      icon: Icon(Icons.wb_sunny_outlined),
      selectedIcon: Icon(Icons.wb_sunny_rounded),
      label: 'AuraCheck',
    ),
    NavigationDestination(
      icon: Icon(Icons.menu_book_outlined),
      selectedIcon: Icon(Icons.menu_book_rounded),
      label: 'Journal',
    ),
    NavigationDestination(
      icon: Icon(Icons.person_outline_rounded),
      selectedIcon: Icon(Icons.person_rounded),
      label: 'You',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AuraColors.lavenderFaint,
      body: IndexedStack(
        index: _index,
        children: const [
          HomeScreen(),
          CirclesScreen(),
          CheckInScreen(),
          JournalScreen(),
          ProfileScreen(),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: AuraColors.lavenderBorder)),
        ),
        child: NavigationBar(
          selectedIndex: _index,
          onDestinationSelected: (index) => setState(() => _index = index),
          destinations: _destinations,
        ),
      ),
    );
  }
}
