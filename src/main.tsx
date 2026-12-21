import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './index.css'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router'
import { ForgotPassword, Login, Profile, Register } from './pages/Account'
import { ClaimStatus, Collection, MyReports, SubmitClaim } from './pages/Claims'
import { Explore } from './pages/Explore'
import { ItemDetails } from './pages/ItemDetails'
import { ReportForm } from './pages/ReportForm'
import { StaffClaim, StaffDashboard, StaffItems } from './pages/Staff'
import { Matches, Messages, Notifications } from './pages/Updates'
import { initDb } from './services/store'
import { ButtonLink, Empty } from './ui/kit'
import { Shell } from './ui/Shell'

// The part after # never reaches the server, so every page also works on GitHub Pages.
const router = createHashRouter([
  { path: '/login', element: <Login /> },
  { path: '/register', element: <Register /> },
  { path: '/forgot-password', element: <ForgotPassword /> },
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Explore /> },
      { path: '/items/:id', element: <ItemDetails /> },
      { path: '/items/:id/claim', element: <SubmitClaim /> },
      { path: '/report/lost', element: <ReportForm key="lost" type="LOST" /> },
      { path: '/report/found', element: <ReportForm key="found" type="FOUND" /> },
      { path: '/reports', element: <MyReports /> },
      { path: '/matches', element: <Matches /> },
      { path: '/claims/:id', element: <ClaimStatus /> },
      { path: '/claims/:id/collection', element: <Collection /> },
      { path: '/messages/:id?', element: <Messages /> },
      { path: '/notifications', element: <Notifications /> },
      { path: '/profile', element: <Profile /> },
      { path: '/staff', element: <StaffDashboard /> },
      { path: '/staff/items', element: <StaffItems /> },
      { path: '/staff/claims/:id', element: <StaffClaim /> },
      { path: '*', element: <Empty title="This page does not exist" action={<ButtonLink to="/">Back to Explore</ButtonLink>} /> },
    ],
  },
])

await initDb()
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />)
