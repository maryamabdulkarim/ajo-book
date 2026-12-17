import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { BackButton } from './components/ui'
import { StoreProvider, useStore } from './data/store'
import { EnterCode, SignIn, Welcome } from './screens/onboarding'
import { YourGroups } from './screens/groups'
import { GroupPage } from './screens/group'

function Start() {
  const { state } = useStore()
  return state.onboarded ? <Navigate to="/groups" replace /> : <Welcome />
}

/** Stand-in for screens that are designed in Figma but not built yet */
function NotBuiltYet() {
  const navigate = useNavigate()
  return (
    <div className="screen">
      <main className="screen-body" style={{ gap: 16 }}>
        <BackButton onClick={() => navigate(-1)} />
        <h1 className="display" style={{ fontSize: 28 }}>
          Coming soon
        </h1>
        <p className="muted">This screen is designed and will be built next.</p>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Start />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/sign-in/code" element={<EnterCode />} />
          <Route path="/groups" element={<YourGroups />} />
          <Route path="/groups/:id" element={<GroupPage />} />
          <Route path="*" element={<NotBuiltYet />} />
        </Routes>
      </HashRouter>
    </StoreProvider>
  )
}
