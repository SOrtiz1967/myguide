import type { RouteObject } from 'react-router'
import { EmailConfirmedPage, EmailLinkInvalidPage } from '../features/auth/pages/EmailLinkPages'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { RecoverPage } from '../features/auth/pages/RecoverPage'
import { RegisterPage } from '../features/auth/pages/RegisterPage'
import { ResetPage } from '../features/auth/pages/ResetPage'
import { ExerciseCreatePage } from '../features/exercises/ExerciseCreatePage'
import { ExerciseEditPage } from '../features/exercises/ExerciseEditPage'
import { ExerciseDetailPage } from '../features/exercises/ExerciseDetailPage'
import { ExerciseSearchPage } from '../features/exercises/ExerciseSearchPage'
import { ExerciseHistoryPage } from '../features/training/ExerciseHistoryPage'
import { MeasuresPage } from '../features/measures/MeasuresPage'
import { PrivacyPage } from '../features/privacy/PrivacyPage'
import { TrendsPage } from '../features/trends/TrendsPage'
import { ActivitySummaryPage } from '../features/training/progress/ActivitySummaryPage'
import { MealPlanPage } from '../features/meal-plan/MealPlanPage'
import { RecommendationsPage } from '../features/recommendations/RecommendationsPage'
import { ProgressDashboardPage } from '../features/progress-dashboard/ProgressDashboardPage'
import { VolumePage } from '../features/training/volume/VolumePage'
import { StagnationPage } from '../features/training/stagnation/StagnationPage'
import { RecoveryPage } from '../features/training/recovery/RecoveryPage'
import { AdherencePage } from '../features/training/adherence/AdherencePage'
import { ExerciseProgressPage } from '../features/training/progress/ExerciseProgressPage'
import { AthleteProfilePage } from '../features/athlete/AthleteProfilePage'
import { SupplementsPage } from '../features/supplements/SupplementsPage'
import { ProgressPhotosPage } from '../features/progress-photos/ProgressPhotosPage'
import { OnboardingPage } from '../features/onboarding/OnboardingPage'
import { PlanPage } from '../features/plan/PlanPage'
import { ActivityPage } from '../features/activity/ActivityPage'
import { FoodCreatePage } from '../features/foods/FoodCreatePage'
import { FoodDetailPage } from '../features/foods/FoodDetailPage'
import { FoodEditPage } from '../features/foods/FoodEditPage'
import { FoodSearchPage } from '../features/foods/FoodSearchPage'
import { SourcesPage } from '../features/foods/SourcesPage'
import { GoalPage } from '../features/goals/GoalPage'
import { AddEntryPage } from '../features/meals/AddEntryPage'
import { DayPage } from '../features/meals/DayPage'
import { EntryDetailPage } from '../features/meals/EntryDetailPage'
import { MealsRedirect } from '../features/meals/MealsRedirect'
import { ProfilePage } from '../features/profile/ProfilePage'
import { RoutineDetailPage } from '../features/training/RoutineDetailPage'
import { RoutineFormPage } from '../features/training/RoutineFormPage'
import { RoutinesPage } from '../features/training/RoutinesPage'
import { TrainingDayPage } from '../features/training/DayPage'
import { SessionPage } from '../features/training/SessionPage'
import { TrainingHomePage } from '../features/training/TrainingHomePage'
import { AppLayout } from './AppLayout'
import { DesignSystemPage } from './DesignSystemPage'
import { HomePage } from './HomePage'
import { OfflinePage } from './OfflinePage'
import { RequireAuth } from './RequireAuth'
import { RequireOnboarding } from './RequireOnboarding'

/**
 * Tabla de rutas de contracts/ui-routes.md. Las rutas privadas pasan por RequireAuth (FR-012);
 * `/sin-conexion` es provisional hasta la historia 4.
 */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: '/registro', element: <RegisterPage /> },
      { path: '/ingresar', element: <LoginPage /> },
      { path: '/recuperar', element: <RecoverPage /> },
      { path: '/restablecer', element: <ResetPage /> },
      { path: '/correo-confirmado', element: <EmailConfirmedPage /> },
      { path: '/correo-no-valido', element: <EmailLinkInvalidPage /> },
      { path: '/sin-conexion', element: <OfflinePage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/bienvenida', element: <OnboardingPage /> },
          {
            element: <RequireOnboarding />,
            children: [
              { path: '/plan', element: <PlanPage /> },
              { path: '/progreso', element: <ProgressDashboardPage /> },
              { path: '/recomendaciones', element: <RecommendationsPage /> },
              { path: '/plan-comidas', element: <MealPlanPage /> },
              { path: '/', element: <HomePage /> },
              { path: '/perfil', element: <ProfilePage /> },
              { path: '/comidas', element: <MealsRedirect /> },
              { path: '/comidas/:fecha', element: <DayPage /> },
              { path: '/comidas/:fecha/agregar', element: <AddEntryPage /> },
              { path: '/comidas/item/:id', element: <EntryDetailPage /> },
              { path: '/objetivo', element: <GoalPage /> },
              { path: '/alimentos', element: <FoodSearchPage /> },
              { path: '/alimentos/nuevo', element: <FoodCreatePage /> },
              { path: '/alimentos/:id', element: <FoodDetailPage /> },
              { path: '/alimentos/:id/editar', element: <FoodEditPage /> },
              { path: '/ejercicios', element: <ExerciseSearchPage /> },
              { path: '/ejercicios/nuevo', element: <ExerciseCreatePage /> },
              { path: '/ejercicios/:id', element: <ExerciseDetailPage /> },
              { path: '/ejercicios/:id/editar', element: <ExerciseEditPage /> },
              { path: '/ejercicios/:id/historia', element: <ExerciseHistoryPage /> },
              { path: '/ejercicios/:id/evolucion', element: <ExerciseProgressPage /> },
              { path: '/medidas', element: <MeasuresPage /> },
              { path: '/fotos', element: <ProgressPhotosPage /> },
              { path: '/suplementos', element: <SupplementsPage /> },
              { path: '/perfil/atleta', element: <AthleteProfilePage /> },
              { path: '/privacidad', element: <PrivacyPage /> },
              { path: '/tendencias', element: <TrendsPage /> },
              { path: '/actividad', element: <ActivityPage /> },
              { path: '/entrenamiento', element: <TrainingHomePage /> },
              { path: '/entrenamiento/dia/:fecha', element: <TrainingDayPage /> },
              { path: '/entrenamiento/sesion/:id', element: <SessionPage /> },
              { path: '/entrenamiento/resumen', element: <ActivitySummaryPage /> },
              { path: '/entrenamiento/volumen', element: <VolumePage /> },
              { path: '/entrenamiento/estancamiento', element: <StagnationPage /> },
              { path: '/entrenamiento/recuperacion', element: <RecoveryPage /> },
              { path: '/entrenamiento/adherencia', element: <AdherencePage /> },
              { path: '/entrenamiento/rutinas', element: <RoutinesPage /> },
              { path: '/entrenamiento/rutinas/nueva', element: <RoutineFormPage /> },
              { path: '/entrenamiento/rutinas/:id', element: <RoutineDetailPage /> },
              { path: '/entrenamiento/rutinas/:id/editar', element: <RoutineFormPage /> },
              { path: '/fuentes', element: <SourcesPage /> },
              { path: '/sistema', element: <DesignSystemPage /> },
            ],
          },
        ],
      },
    ],
  },
]
