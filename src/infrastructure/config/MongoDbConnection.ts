import mongoose  from "mongoose";


export async function OpenConnectionToMongo (connectionString: string,dbName:string):Promise<void> {
    mongoose.connection.once('open', () => console.log('MongoDB connection successful'));
    mongoose.connection.on('error', err => {console.error('MongoDB connection error', err);});

    await mongoose.connect(connectionString,{dbName:dbName ,});
}
