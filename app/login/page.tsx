import Login from '../login';
import { STAFF_THEME_SCRIPT } from '../staff-theme-script';
import '../staff.css';

export const dynamic = 'force-dynamic';

export default function StaffLogin() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: STAFF_THEME_SCRIPT }} />
      <Login />
    </>
  );
}
