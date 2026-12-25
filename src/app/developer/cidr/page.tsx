import type { Metadata } from 'next';
import ToolLayout from '@/components/layout/ToolLayout';
import CidrTool from '@/components/tools/cidr/CidrTool';
import Guide from '@/components/tools/cidr/Guide';
import { toolMetadata, type ToolPageInfo } from '@/lib/seo';

const PAGE: ToolPageInfo = {
  href: '/developer/cidr/',
  title: 'CIDR 계산기 — IPv4 서브넷 마스크·IP 범위 계산 | Bluedove',
  description:
    'IPv4 CIDR 계산기. 네트워크·브로드캐스트 주소, 사용 가능한 호스트 범위, 서브넷 마스크를 계산하고 서브넷 분할, IP 범위의 CIDR 변환, IP 포함 여부 확인을 지원합니다.',
  keywords: ['CIDR 계산기', '서브넷 계산기', '서브넷 마스크 계산', 'IP 대역 계산', 'IP 범위 CIDR 변환', '서브넷 분할', 'subnet calculator', 'CIDR calculator', 'IPv4', 'VPC 서브넷'],
  faq: [
    {
      q: '/24에서 쓸 수 있는 IP는 왜 256개가 아니라 254개인가요?',
      a: '첫 주소는 네트워크 주소, 마지막 주소는 브로드캐스트 주소로 쓰여 장비에 할당하지 않기 때문입니다. 예외로 /31은 점대점 링크에서 2개를 모두 쓰고(RFC 3021), /32는 주소 1개를 가리킵니다.',
    },
    {
      q: 'AWS 서브넷에서는 사용 가능한 IP 수가 왜 더 적나요?',
      a: 'AWS는 서브넷마다 처음 4개와 마지막 1개, 모두 5개 주소를 예약합니다. 그래서 /24 서브넷에서 쓸 수 있는 주소는 251개입니다. AWS VPC의 IPv4 서브넷은 /16부터 /28까지 만들 수 있습니다.',
    },
    {
      q: '0.0.0.0/0과 /32는 무엇을 뜻하나요?',
      a: '0.0.0.0/0은 모든 IPv4 주소를 뜻하며 기본 경로나 전체 허용 규칙에 씁니다. /32는 주소 하나만 가리키므로 방화벽에서 특정 IP만 허용할 때 씁니다.',
    },
    {
      q: 'IPv6도 계산할 수 있나요?',
      a: '현재는 IPv4만 지원합니다. 입력한 주소는 서버로 전송되지 않고 브라우저 안에서만 계산됩니다.',
    },
  ],
  related: ['/developer/url/', '/developer/yaml/', '/developer/timestamp/', '/developer/jwt/', '/developer/uuid/', '/developer/base64/'],
};

export const metadata: Metadata = toolMetadata(PAGE);

export default function Page() {
  return (
    <ToolLayout
      page={PAGE}
      heroDesc={<>IPv4 CIDR의 네트워크 주소, 호스트 범위, 서브넷 마스크를 계산합니다. <br/>서브넷 분할과 IP 범위 변환, 포함 여부 확인도 할 수 있습니다.</>}
      guide={<Guide />}
    >
      <CidrTool />
    </ToolLayout>
  );
}
