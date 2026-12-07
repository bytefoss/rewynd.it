import { Bot } from 'lucide-react';
import { useData } from '../../app/hooks';
import { NotInExport, PageHeader } from '../../components/common';
import { FactSections } from '../meta-data/FactSections';

export default function AiPage() {
  const d = useData();
  if (!d.capabilities.aiConversations) return <NotInExport what="AI conversations" />;
  return (
    <div>
      <PageHeader title="AI conversations" icon={Bot} description="Conversations with Meta AI, as recorded in your export." />
      <FactSections sections={d.messages.ai} />
    </div>
  );
}
