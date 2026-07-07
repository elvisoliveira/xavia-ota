import Image from 'next/image';
import { useRouter } from 'next/router';

export default function Layout({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const navItems = [
    { name: 'Dashboard', path: '/dashboard' },
    { name: 'Releases', path: '/releases' },
  ];

  const handleLogout = () => {
    localStorage.removeItem('isAuthenticated');
    router.push('/');
  };

  return (
    <div className="layout">
      <header>
        <Image
          src="/xavia_logo.png"
          width={200}
          height={200}
          style={{ objectFit: 'contain' }}
          alt="Xavia Logo"
        />
      </header>
      <div className="body">
        <nav>
          <div className="links">
            {navItems.map((item) => (
              <button
                key={item.path}
                className={router.pathname === item.path ? 'active' : ''}
                onClick={() => router.push(item.path)}>
                {item.name}
              </button>
            ))}
          </div>
          <button className="danger" onClick={handleLogout}>
            Logout
          </button>
        </nav>
        <main>{children}</main>
      </div>
    </div>
  );
}
