import { useState } from 'react';
import {
    ActionIcon,
    AppShell,
    Button,
    Container,
    Group,
    Text,
    Tooltip,
    UnstyledButton,
    useComputedColorScheme,
    useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
    IconBarbell,
    IconChartLine,
    IconCheck,
    IconInfoCircle,
    IconMoon,
    IconSparkles,
    IconSun,
} from '@tabler/icons-react';
import WorkoutLogger from './components/WorkoutLogger';
import Dashboard from './components/Dashboard';
import Recommendation from './components/Recommendation';
import ModelExplainer from './components/ModelExplainer';
import classes from './App.module.css';

const TABS = [
    { id: 'dashboard', label: 'Dashboard', icon: IconChartLine },
    { id: 'log', label: 'Log', icon: IconBarbell },
    { id: 'ai', label: 'AI Coach', icon: IconSparkles },
];

// Matches Mantine's `md` breakpoint: below it the tabs move to a bottom bar.
const DESKTOP_QUERY = '(min-width: 62em)';

function ColorSchemeToggle() {
    const { setColorScheme } = useMantineColorScheme();
    const computed = useComputedColorScheme('dark');
    const next = computed === 'dark' ? 'light' : 'dark';

    return (
        <Tooltip label={`Switch to ${next} mode`}>
            <ActionIcon
                variant="default"
                size="lg"
                aria-label={`Switch to ${next} mode`}
                onClick={() => setColorScheme(next)}
            >
                {computed === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
            </ActionIcon>
        </Tooltip>
    );
}

export default function App() {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [refreshKey, setRefreshKey] = useState(0);
    const [explainerOpen, explainer] = useDisclosure(false);
    const isDesktop = useMediaQuery(DESKTOP_QUERY, true, { getInitialValueInEffect: false });

    const handleWorkoutLogged = (result) => {
        notifications.show({
            title: 'Workout logged',
            message: `Recovery: about ${result.recovery.recovery_estimate} before your next session.`,
            color: 'teal',
            icon: <IconCheck size={18} />,
        });
        // Remount the data pages so they fetch the new session.
        setRefreshKey((k) => k + 1);
    };

    const goToLog = () => setActiveTab('log');


    return (
        <AppShell
            header={{ height: 64 }}
            footer={{ height: 68, collapsed: isDesktop }}
            padding="md"
        >
            <AppShell.Header>
                <Container size="lg" h="100%">
                    <Group h="100%" justify="space-between" wrap="nowrap">
                        <Group gap="xs" wrap="nowrap">
                            <img src="/smartlift-icon.svg" alt="" width={30} height={30} />
                            <Text fw={700} size="lg">SmartLift</Text>
                        </Group>

                        <Group gap={4} visibleFrom="md" component="nav" aria-label="Sections">
                            {TABS.map((tab) => {
                                const active = activeTab === tab.id;
                                return (
                                    <Button
                                        key={tab.id}
                                        variant={active ? 'light' : 'subtle'}
                                        color={active ? undefined : 'gray'}
                                        leftSection={<tab.icon size={16} />}
                                        aria-current={active ? 'page' : undefined}
                                        onClick={() => setActiveTab(tab.id)}
                                    >
                                        {tab.label}
                                    </Button>
                                );
                            })}
                        </Group>

                        <Group gap="xs" wrap="nowrap">
                            <ColorSchemeToggle />
                            <Button
                                variant="default"
                                leftSection={<IconInfoCircle size={16} />}
                                onClick={explainer.open}
                                visibleFrom="sm"
                            >
                                How it works
                            </Button>
                            <ActionIcon
                                variant="default"
                                size="lg"
                                aria-label="How it works"
                                onClick={explainer.open}
                                hiddenFrom="sm"
                            >
                                <IconInfoCircle size={18} />
                            </ActionIcon>
                        </Group>
                    </Group>
                </Container>
            </AppShell.Header>

            <AppShell.Main>
                <Container size="lg" py="md">
                    {activeTab === 'log' && <WorkoutLogger onWorkoutLogged={handleWorkoutLogged} />}
                    {activeTab === 'dashboard' && <Dashboard key={refreshKey} onLogWorkout={goToLog} />}
                    {activeTab === 'ai' && <Recommendation key={refreshKey} />}
                </Container>
            </AppShell.Main>

            <AppShell.Footer className={classes.footer}>
                <nav className={classes.bottomNav} aria-label="Sections">
                    {TABS.map((tab) => {
                        const active = activeTab === tab.id;
                        return (
                            <UnstyledButton
                                key={tab.id}
                                className={classes.bottomNavItem}
                                data-active={active || undefined}
                                aria-current={active ? 'page' : undefined}
                                onClick={() => setActiveTab(tab.id)}
                            >
                                <tab.icon size={22} stroke={1.75} />
                                <span>{tab.label}</span>
                            </UnstyledButton>
                        );
                    })}
                </nav>
            </AppShell.Footer>

            <ModelExplainer opened={explainerOpen} onClose={explainer.close} />
        </AppShell>
    );
}
