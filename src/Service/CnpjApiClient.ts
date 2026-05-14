import axios from "axios";
import { loadExternalApiUri } from "../infrastructure/config/EnvironmentConfig..js";


interface CompanyAnalysisData {
  companyName: string;
  tradeName: string;
  legalNature: string;
  companySize: string;
  shareCapital: number;
  registrationStatus: string;
  activityStartDate: string;
  mainCnae: {
    code: number;
    description: string;
  };
  address: {
    state: string;
    city: string;
    district: string;
    zipCode: string;
  };
  partners: {
    name: string;
    qualification: string;
    joinedAt: string;
  }[];
  taxRegimes: {
    year: number;
    taxationForm: string;
  }[];
}


type Socio = {
  nome: string;
  qualificacao: string;
  data_entrada_sociedade: string;
};

type RegimeTributario = {
  ano: number;
  forma_de_tributacao: string;
};


export async function cnpjApiClient(cnpj:string): Promise<CompanyAnalysisData>{  

  const configure = loadExternalApiUri();
  const url = `${configure.uri}${cnpj}`;
  const response = await axios.get(url);
  const data = response.data;

  return mapedResponse(data);
    
}

function mapedResponse(data:any):CompanyAnalysisData{

  const dataMapped: CompanyAnalysisData = {
    companyName: data.razao_social ?? "",
    tradeName: data.nome_fantasia ?? "",
    legalNature: data.natureza_juridica ?? "",
    companySize: data.porte ?? "",
    shareCapital: data.capital_social ?? 0,
    registrationStatus: String(data.situacao_cadastral ?? ""),
    activityStartDate: data.data_inicio_atividade ?? "",
    mainCnae: {
      code: data.cnae_principal?.codigo ?? data.cnae_fiscal ?? 0,
      description: data.cnae_principal?.descricao ?? data.cnae_fiscal_descricao ?? "",
    },
    address: {
      state: data.endereco?.uf ?? data.uf ?? "",
      city: data.endereco?.municipio ?? data.municipio ?? "",
      district: data.endereco?.bairro ?? data.bairro ?? "",
      zipCode: data.endereco?.cep ?? data.cep ?? "",
    },
    partners: (data.socios ?? data.qsa ?? []).map((socio: Socio) => ({
      name: socio.nome,
      qualification: socio.qualificacao,
      joinedAt: socio.data_entrada_sociedade,
    })),
    taxRegimes: (data.regimes_tributarios ?? data.regime_tributario ?? []).map((regime: RegimeTributario) => ({
      year: regime.ano,
      taxationForm: regime.forma_de_tributacao,
    })),
  };

 
  return dataMapped;
}
