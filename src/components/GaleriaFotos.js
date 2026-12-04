import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
    Alert,
    Dimensions,
    FlatList,
    Image,
    Linking,
    Pressable,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';

// Fora do componente: referência à pasta permanente de fotos
const pasta = new Directory(Paths.document, 'fotos');

async function guardarNaPasta(uri) {
  pasta.create({ idempotent: true });
  const origem = new File(uri);
  const extensao = uri.split('.').pop()?.split('?')[0] || 'jpg';
  const nome = `${Date.now()}.${extensao}`;
  const destino = new File(pasta, nome);
  await origem.copy(destino);
  return destino.uri;
}

function calcularEspacoMB() {
  pasta.create({ idempotent: true });
  const total = pasta
    .list()
    .filter((item) => item instanceof File)
    .reduce((soma, f) => soma + (f.size ?? 0), 0);
  return (total / 1024 / 1024).toFixed(1);
}

export default function GaleriaFotos() {
  const { tema } = useTheme();
  const [fotos, setFotos] = useState([]);
  const [espacoMB, setEspacoMB] = useState('0.0');

  const atualizarListaEEspaco = () => {
    pasta.create({ idempotent: true });
    const guardadas = pasta
      .list()
      .filter((item) => item instanceof File)
      .sort((a, b) => b.name.localeCompare(a.name))
      .map((f) => ({ id: f.uri, uri: f.uri }));

    setFotos(guardadas);
    setEspacoMB(calcularEspacoMB());
  };

  useEffect(() => {
    atualizarListaEEspaco();
  }, []);

  async function adicionarFoto(uri) {
    const uriGuardado = await guardarNaPasta(uri);
    const nova = { id: uriGuardado, uri: uriGuardado };
    setFotos((atuais) => [nova, ...atuais]);
    setEspacoMB(calcularEspacoMB());
  }

  async function escolherDaGaleria() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert(
        'Permissão necessária',
        'Precisas de permitir o acesso à galeria para escolher fotos.',
        permissao.canAskAgain
          ? [{ text: 'OK' }]
          : [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Definições', onPress: () => Linking.openSettings() },
            ]
      );
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });

    if (!resultado.canceled && resultado.assets?.[0]?.uri) {
      await adicionarFoto(resultado.assets[0].uri);
    }
  }

  async function tirarFoto() {
    const permissao = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert(
        'Permissão necessária',
        'Precisas de permitir o acesso à câmara para tirar fotos.',
        permissao.canAskAgain
          ? [{ text: 'OK' }]
          : [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Definições', onPress: () => Linking.openSettings() },
            ]
      );
      return;
    }

    const resultado = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });

    if (!resultado.canceled && resultado.assets?.[0]?.uri) {
      await adicionarFoto(resultado.assets[0].uri);
    }
  }

  function apagarFoto(foto) {
    Alert.alert('Apagar foto?', 'Não dá para desfazer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () => {
          new File(foto.uri).delete();
          setFotos((atuais) => atuais.filter((f) => f.id !== foto.id));
          setEspacoMB(calcularEspacoMB());
        },
      },
    ]);
  }

  function apagarTudo() {
    Alert.alert('Apagar tudo?', 'Todas as fotos guardadas serão apagadas.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar tudo',
        style: 'destructive',
        onPress: () => {
          pasta.delete();
          pasta.create({ idempotent: true });
          setFotos([]);
          setEspacoMB('0.0');
        },
      },
    ]);
  }

  const tamanhoColuna = (Dimensions.get('window').width - 32 - 16) / 3;

  return (
    <View style={[styles.container, { backgroundColor: tema.fundo }]}>
      <View style={styles.acoes}>
        <TouchableOpacity
          style={[styles.botao, { backgroundColor: tema.corPrimaria }]}
          onPress={tirarFoto}
        >
          <Text style={styles.textoBotao}>📷 Câmara</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.botao, { backgroundColor: tema.corPrimaria }]}
          onPress={escolherDaGaleria}
        >
          <Text style={styles.textoBotao}>🖼️ Galeria</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.barraInfo}>
        <Text style={[styles.infoTexto, { color: tema.textoSecundario }]}>
          Espaço ocupado: {espacoMB} MB ({fotos.length})
        </Text>

        {fotos.length > 0 && (
          <TouchableOpacity onPress={apagarTudo}>
            <Text style={styles.apagarTudoTexto}>Apagar tudo</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={fotos}
        numColumns={3}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={styles.linhaGrelha}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          <Text style={[styles.vazio, { color: tema.textoSecundario }]}>
            Ainda não há fotos guardadas. Usa a Câmara ou a Galeria.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onLongPress={() => apagarFoto(item)}
            style={[
              styles.itemGrelha,
              { width: tamanhoColuna, height: tamanhoColuna },
            ]}
          >
            <Image source={{ uri: item.uri }} style={styles.imagem} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  acoes: {
    flexDirection: 'row',
    gap: 10,
  },
  botao: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  textoBotao: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  barraInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  infoTexto: {
    fontSize: 13,
    fontWeight: '500',
  },
  apagarTudoTexto: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  lista: {
    paddingBottom: 20,
  },
  linhaGrelha: {
    gap: 8,
    marginBottom: 8,
  },
  itemGrelha: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  imagem: {
    width: '100%',
    height: '100%',
  },
  vazio: {
    textAlign: 'center',
    marginTop: 32,
    fontSize: 14,
  },
});