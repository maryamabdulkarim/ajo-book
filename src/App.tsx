import { Intro } from './screens/intro'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider } from './data/store'
import { ToastHost } from './components/Toast'
import { EnterCode, SignIn, Welcome } from './screens/onboarding'
import { SearchPage, YourGroups } from './screens/groups'
import { GroupPage } from './screens/group'
import { EditPerson, PersonDetails } from './screens/person'
import { NewGroup, NewRound } from './screens/newgroup'
import { ChangeHistory, GroupSettings, RecordsPrint } from './screens/settings'
import { Account, EmailPage, LanguagePage, Privacy } from './screens/account'
import { MembersLinkPage, MemberView } from './screens/link'
import { SplashPreview, Start } from './screens/splash'
import { Landing } from './screens/landing'
import { OwingPage } from './screens/owing'
import { AdminDashboard, AdminSignIn } from './screens/admin'

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Start />} />
          <Route path="/intro" element={<Intro />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/sign-in/code" element={<EnterCode />} />
          <Route path="/groups" element={<YourGroups />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/owing" element={<OwingPage />} />
          <Route path="/groups/new" element={<NewGroup />} />
          <Route path="/groups/:id/new-round" element={<NewRound />} />
          <Route path="/groups/:id/settings/*" element={<GroupSettings />} />
          <Route path="/groups/:id/history" element={<ChangeHistory />} />
          <Route path="/groups/:id/records" element={<RecordsPrint />} />
          <Route path="/groups/:id/link" element={<MembersLinkPage />} />
          <Route path="/groups/:id/people/:mid/edit" element={<EditPerson />} />
          <Route path="/groups/:id/people/:mid/*" element={<PersonDetails />} />
          <Route path="/groups/:id/*" element={<GroupPage />} />
          <Route path="/g/:code" element={<MemberView />} />
          <Route path="/account" element={<Account />} />
          <Route path="/account/language" element={<LanguagePage />} />
          <Route path="/account/email" element={<EmailPage />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/splash/:kind" element={<SplashPreview />} />
          <Route path="/landing" element={<Landing />} />
          <Route path="/admin" element={<AdminSignIn />} />
          <Route path="/admin/overview" element={<AdminDashboard />} />
          <Route path="/admin/holders/:hid" element={<AdminDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastHost />
      </HashRouter>
    </StoreProvider>
  )
}
