import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import LandingView from '../views/LandingView.vue'
import GameDetailView from '../views/GameDetailView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import ImportView from '../views/ImportView.vue'

const routes = [
  { path: '/', name: 'home', component: LandingView },
  { path: '/explore', name: 'explore', component: HomeView },
  { path: '/import', name: 'import', component: ImportView },
  { path: '/stats', name: 'stats', component: () => import('../views/StatsView.vue') },
  { path: '/tools', name: 'tools', component: () => import('../views/ToolsView.vue') },
  {
    path: '/tools/analysis',
    name: 'analysis-board',
    component: () => import('../views/AnalysisBoardView.vue'),
  },
  {
    path: '/tools/openings',
    name: 'opening-explorer',
    component: () => import('../views/OpeningExplorerView.vue'),
  },
  {
    path: '/argus',
    name: 'argus',
    component: () => import('../views/ArgusView.vue'),
  },
  {
    path: '/tools/argus',
    name: 'play-argus',
    component: () => import('../views/PlayArgusView.vue'),
  },
  {
    path: '/tools/lichess',
    name: 'play-lichess',
    component: () => import('../views/LichessPlayView.vue'),
  },

  { path: '/game/:id', name: 'game-detail', component: GameDetailView },
  {
    path: '/404',
    name: 'not-found',
    component: NotFoundView,
  },
  { path: '/legal', name: 'legal', component: () => import('../views/LegalNoticeView.vue') },
  { path: '/privacy', name: 'privacy', component: () => import('../views/PrivacyView.vue') },
  { path: '/terms', name: 'terms', component: () => import('../views/TermsView.vue') },
  { path: '/licenses', name: 'licenses', component: () => import('../views/LicensesView.vue') },
  { path: '/:pathMatch(.*)*', component: NotFoundView },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return { top: 0, behavior: 'smooth' }
    }
  },
})

export default router
