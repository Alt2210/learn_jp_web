import { useApp } from '../api';
import { Banner, Room, NotebookPaper } from '../components/ui';
import ProfileForm from '../features/account/ProfileForm';
import GameScreen from '../features/activities/GameScreen';
import Admin from '../features/admin/Admin';
import Support from '../features/support/Support';
import Settings from '../features/account/Settings';
import { Quests } from '../features/learning/Journal';
import { Password } from './Password';
import { Report } from './Report';
import type { Route, Nav } from '../app/navigation';
export function Office({ route, push, back }: Nav & { route: Route }) {
  const store = useApp();
  if (route.name === 'schoolreview')
    return <GameScreen activity="review" level={1} onBack={back} />;
  if (route.name === 'quests') return <Quests back={back} />;
  if (route.name === 'report') return <Report push={push} back={back} />;
  if (route.name === 'admin') return <Admin back={back} />;
  if (route.name === 'supportinbox' || route.name === 'supportrequest')
    return <Support inbox={route.name === 'supportinbox'} back={back} />;
  if (route.name === 'password') return <Password back={back} />;
  if (route.name === 'profile')
    return (
      <Room title="Hồ sơ trường" back={back} scene="office" width={580}>
        <NotebookPaper>
          <Banner
            title="Tấm biển của ngôi trường"
            scene="office"
            subtitle="Tên trường và hồ sơ học tập sẽ đồng hành cùng bạn trong câu chuyện."
          />
          <ProfileForm
            onSave={async (profile) => {
              if (await store.action({ kind: 'profile', profile })) back();
              else throw Error(useApp.getState().error);
            }}
          />
        </NotebookPaper>
      </Room>
    );
  return <Settings back={back} />;
}
