#include <jni.h>
/* build senza la chiave di Telegram (segreti assenti): stringa vuota, Telegram spento */
JNIEXPORT jstring JNICALL Java_com_perpetux_sintonia_player_Tg_k(JNIEnv *e, jclass c, jint q) {
    return (*e)->NewStringUTF(e, "");
}
