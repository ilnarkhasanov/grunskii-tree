import { useState } from "react";
import { Center, Stack, Text, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useParams } from "react-router-dom";

import { ErrorState } from "../../../shared/ui/ErrorState";
import { LoadingState } from "../../../shared/ui/LoadingState";
import { useTreeGraph } from "../api/useTreeGraph";
import type { Person } from "../model/types";
import { PersonDetailsDrawer } from "./PersonDetailsDrawer";
import { TreeCanvas } from "./TreeCanvas";

export function TreePage() {
  const { treeId } = useParams<{ treeId: string }>();
  const treeQuery = useTreeGraph(treeId);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [drawerOpened, drawer] = useDisclosure(false);

  const selectPerson = (person: Person) => {
    setSelectedPerson(person);
    drawer.open();
  };

  if (!treeId) {
    return (
      <ErrorState message="В адресе страницы отсутствует идентификатор дерева." />
    );
  }

  if (treeQuery.isPending) return <LoadingState />;

  if (treeQuery.isError) {
    return (
      <ErrorState
        message={
          treeQuery.error instanceof Error
            ? treeQuery.error.message
            : "Неизвестная ошибка"
        }
        onRetry={() => treeQuery.refetch()}
      />
    );
  }

  if (treeQuery.data.people.length === 0) {
    return (
      <Center h="100%">
        <Stack align="center" gap="xs">
          <Title order={3}>Дерево пока пустое</Title>
          <Text c="dimmed">В нём ещё нет людей и родственных связей.</Text>
        </Stack>
      </Center>
    );
  }

  return (
    <>
      <TreeCanvas graph={treeQuery.data} onPersonSelect={selectPerson} />
      <PersonDetailsDrawer
        person={selectedPerson}
        opened={drawerOpened}
        onClose={drawer.close}
      />
    </>
  );
}
