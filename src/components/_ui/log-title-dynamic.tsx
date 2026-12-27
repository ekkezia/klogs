'use client'

import { useLogTitleContext } from '@/contexts/log-title-context';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// `award`: a small 🏆 after the title for winning projects
const LogTitleDynamic: React.FC<{ title: string; award?: boolean }> = ({ title, award }) => {
  const { setTitle, setLoading } = useLogTitleContext()
  
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname) return;
  
    setLoading(true);
    if (pathname.split("/")[2]) {
      setTitle(`🗒️ ${title}${award ? " 🏆" : ""}`);
    } else {
      setTitle(null);
    }
    setLoading(false);

  }, [pathname, title, award]);
  
  
  return <></>
}

export default LogTitleDynamic