import 'dotenv/config'

function requireEnv(name: string): string {
    const value = process.env[name]

    if (!value) {
        throw new Error(`Environment variable ${name} is required.`)
    }

    return value
}

export interface rabbitConfigure {
    inputQueue: string
    outputQueue: string
    url: string
    Exchange: string
    publishRoutingKey: string
}

export interface mongoDbConfigure{
    connectionString: string
    collection: string
    dbName:string
}

export interface brasilApiConfigure{
    uri:string
}

export function loadRabbitConfigure(): rabbitConfigure {

    return {
        url: requireEnv('URL'),
        Exchange: requireEnv('EXCHANGE'),
        publishRoutingKey: requireEnv('PUBLISHROUTINGKEY'),
        outputQueue: requireEnv('OUTPUTQUEUE'),
        inputQueue: requireEnv('INPUTQUEUE')
    }
}

export function loadMongoDbConfigure(): mongoDbConfigure{
    return{
        connectionString: requireEnv('CONNECTIONSTRINGMONGO'),
        collection:requireEnv('COLLECTION'),
        dbName:requireEnv('DBNAME')

    }
}

export function loadExternalApiUri():brasilApiConfigure{
    return{
      uri:requireEnv('BRASILAPIURI')
    }
    
}