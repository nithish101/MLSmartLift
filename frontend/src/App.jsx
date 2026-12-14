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
    useMantineTheme,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { Notifications } from '@mantine/notifications';
import {
    IconBarbell,
    IconChartLine,
    IconInfoCircle,
    IconMoon,
    IconSparkles,
    IconSun,
} from '@tabler/icons-react';
import WorkoutLogger from './components/WorkoutLogger';
import { useSelectedExercise } from './hooks/useSelectedExercise';
import { useWorkoutDraft } from './hooks/useWorkoutDraft';
import Dashboard from './components/Dashboard';
import Recommendation from './components/Recommendation';
import ModelExplainer from './components/ModelExplainer';
import classes from './App.module.css';

const TABS = [
    { id: 'dashboard', label: 'Dashboard', icon: IconChartLine },
    { id: 'log', label: 'Log', icon: IconBarbell },
    { id: 'ai', label: 'AI Coach', icon: IconSparkles },
];

// Leaves room for the iPhone status bar when SmartLift runs from the home screen
// (index.html sets viewport-fit=cover). Mantine already pads the footer.
const HEADER_HEIGHT = 'calc(4rem + env(safe-area-inset-top, 0px))';

function ColorSchemeToggle() {
    const { setColorScheme } = useMantineColorScheme();
    const computed = useComputedColorScheme('dark');
    const next = computed === 'dark' ? 'light' : 'dark';

    return (
        <Tooltip label={`Switch to ${next} mode`}>
            <ActionIcon
                variant="default"
                size="xl"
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
    // One lift for the whole app, so logging squats and then opening the
    // AI Coach shows the squat recommendation.
    const [exercise, setExercise] = useSelectedExercise();
    // Kept here, not in the Log page, so unsaved sets survive switching tabs.
    const draft = useWorkoutDraft();
    const [explainerOpen, explainer] = useDisclosure(false);
    const theme = useMantineTheme();
    // Below the md breakpoint the tabs move to a bottom bar.
    const isDesktop = useMediaQuery(`(min-width: ${theme.breakpoints.md})`, true, {
        getInitialValueInEffect: false,
    });

    const goToLog = () => setActiveTab('log');
    const page = { exercise, onExerciseChange: setExercise };

    return (
        <AppShell
            header={{ height: HEADER_HEIGHT }}
            footer={{ height: 68, collapsed: isDesktop }}
            padding="md"
        >
            <Notifications position="top-right" className={classes.notifications} />

            <AppShell.Header className={classes.header}>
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
                                size="md"
                                leftSection={<IconInfoCircle size={16} />}
                                onClick={explainer.open}
                                visibleFrom="sm"
                            >
                                How it works
                            </Button>
                            <ActionIcon
                                variant="default"
                                size="xl"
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
                    {/* Pages mount when shown, so each visit fetches fresh data. */}
                    {activeTab === 'log' && <WorkoutLogger {...page} draft={draft} />}
                    {activeTab === 'dashboard' && <Dashboard {...page} onLogWorkout={goToLog} />}
                    {activeTab === 'ai' && <Recommendation {...page} />}
                </Container>
            </AppShell.Main>

            {/* hiddenFrom also takes the bar out of the tab order on desktop;
                collapsed alone only slides it off-screen. */}
            <AppShell.Footer hiddenFrom="md">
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
