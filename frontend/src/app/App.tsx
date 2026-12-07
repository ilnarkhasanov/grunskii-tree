import { AppShell, Box, Button, Group, Title } from "@mantine/core";
import { IconQuestionMark } from "@tabler/icons-react";
import { Navigate, Route, Routes } from "react-router-dom";

import { apiConfig } from "../api/config";
import { TreePage } from "../features/tree/ui/TreePage";

export function App() {
  return (
    <AppShell header={{ height: 76 }} padding={0} h="100dvh">
      <AppShell.Header px={{ base: "sm", sm: "lg" }}>
        <Group h="100%" justify="space-between" wrap="nowrap">
          <Group gap={40} wrap="nowrap">
            <Group gap={10} wrap="nowrap">
              <Box
                w={40}
                h={40}
                bd="1px solid #789181"
                style={{
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  color: "#315c46",
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  fontSize: 22,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                Г
              </Box>
              <Title
                order={2}
                fz={{ base: 21, sm: 24 }}
                c="#294a3b"
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                Грунское дерево
              </Title>
            </Group>

            <Group gap="xs" wrap="nowrap" visibleFrom="sm">
              <Button variant="light" color="forest" radius="md">
                Дерево
              </Button>
              <Button
                component="a"
                href="https://t.me/lexa_hacker"
                target="_blank"
                rel="noreferrer"
                variant="subtle"
                radius="md"
                leftSection={<IconQuestionMark size={18} />}
                styles={{
                  root: {
                    color: "#68736c",
                    "&:hover": {
                      backgroundColor: "#c4d9ca",
                      color: "#315c46",
                    },
                  },
                }}
              >
                Помощь
              </Button>
            </Group>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main h="100dvh">
        <Routes>
          <Route
            path="/"
            element={
              <Navigate to={`/trees/${apiConfig.defaultTreeId}`} replace />
            }
          />
          <Route path="/trees/:treeId" element={<TreePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell.Main>
    </AppShell>
  );
}
