import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'discover',
        loadComponent: () =>
          import('../pages/discover/discover.page').then((m) => m.DiscoverPage),
      },
      {
        path: 'friends',
        loadComponent: () => import('../pages/friends/friends.page').then((m) => m.FriendsPage),
      },
      {
        path: 'chats',
        loadComponent: () => import('../pages/chats/chats.page').then((m) => m.ChatsPage),
      },
      {
        path: 'chat/:id',
        loadComponent: () => import('../pages/chat/chat.page').then((m) => m.ChatPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('../pages/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: '',
        redirectTo: '/tabs/discover',
        pathMatch: 'full',
      },
      {
        path: '**',
        redirectTo: 'discover',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/discover',
    pathMatch: 'full',
  },
];
